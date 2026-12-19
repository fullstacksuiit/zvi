// The private visitor dashboard. Cloudflare Access logs you in; the GoatCounter key never leaves this Worker.
import { DASHBOARD } from "./dashboard.js";

const GOATCOUNTER = "https://zvi.goatcounter.com/api/v0";
const RANGES = [1, 7, 30, 90];
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const IST_OFFSET_MS = 330 * 60_000;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export default {
  async fetch(request, env) {
    // Access already blocks strangers at Cloudflare's edge; checking its signed token here keeps the data safe if Access is ever switched off.
    if (!(await hasAccess(request, env))) return new Response("Forbidden", { status: 403 });

    const url = new URL(request.url);
    if (url.pathname === "/") {
      return new Response(DASHBOARD, { headers: { "Content-Type": "text/html; charset=utf-8", ...PRIVATE } });
    }
    if (url.pathname === "/api/summary") {
      const days = RANGES.includes(Number(url.searchParams.get("days"))) ? Number(url.searchParams.get("days")) : 7;
      return answer(() => summary(days, env.GOATCOUNTER_KEY));
    }
    if (url.pathname === "/api/lists") {
      const from = url.searchParams.get("from"), to = url.searchParams.get("to");
      if (!validDays(from, to)) return Response.json({ error: "Give from and to as days, at most a year ago" }, { status: 400, headers: PRIVATE });
      return answer(() => listsForDays(from, to, env.GOATCOUNTER_KEY));
    }
    return new Response("Not found", { status: 404 });
  },
};

const PRIVATE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

async function answer(work) {
  try {
    return Response.json(await work(), { headers: PRIVATE });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "GoatCounter did not answer" }, { status: 502, headers: PRIVATE });
  }
}

async function summary(days, key) {
  // Periods start at midnight in India, so each bar is one whole calendar day and the two periods line up day by day.
  const now = new Date();
  const today = istDay(now);
  const firstDay = addDays(today, -(days - 1));
  const start = istStart(firstDay);
  const end = nextHour(now);
  const range = { start: start.toISOString(), end: end.toISOString() };
  // Today takes the whole of yesterday, so the chart can show yesterday's hours that are still to come today.
  const previousRange = days === 1
    ? { start: new Date(start - DAY_MS).toISOString(), end: range.start }
    : { start: istStart(addDays(firstDay, -days)).toISOString(), end: range.start };

  const [current, previous, breakdown] = await Promise.all([
    goatcounter(key, "/stats/total", range),
    goatcounter(key, "/stats/total", previousRange),
    lists(key, start, end),
  ]);

  const previousFirstDay = addDays(firstDay, -days);
  const previousHourly = days === 1 ? hoursOn(previous, previousFirstDay) : undefined;
  return {
    days,
    total: current.total ?? 0,
    // Today is still going on, so it compares with yesterday up to the same hour, not with the whole of yesterday.
    previous: days === 1 ? sum(previousHourly.slice(0, istHour(now) + 1)) : previous.total ?? 0,
    previousWhole: previous.total ?? 0,
    daily: pickDays(current, firstDay, days),
    previousDaily: pickDays(previous, previousFirstDay, days),
    hourly: days === 1 ? hoursOn(current, today) : undefined,
    previousHourly,
    ...breakdown,
  };
}

async function listsForDays(from, to, key) {
  const now = new Date();
  const start = istStart(from);
  const end = to === istDay(now) ? nextHour(now) : istStart(addDays(to, 1));
  const [total, breakdown] = await Promise.all([
    goatcounter(key, "/stats/total", { start: start.toISOString(), end: end.toISOString() }),
    lists(key, start, end),
  ]);
  return { from, to, total: total.total ?? 0, ...breakdown };
}

async function lists(key, start, end) {
  const range = { start: start.toISOString(), end: end.toISOString() };
  // GoatCounter keeps devices and places by day, and a range that ends at midnight would pull in the next day; ending an hour earlier keeps the same days.
  const dayRange = { start: range.start, end: new Date(Math.max(start, end - HOUR_MS)).toISOString() };
  const [sources, systems, placeRows] = await Promise.all([
    // More than 6, because names like "ig" and "instagram.com" join into one row below.
    goatcounter(key, "/stats/toprefs", { ...range, limit: 12 }),
    goatcounter(key, "/stats/systems", { ...dayRange, limit: 6 }),
    places(key, dayRange),
  ]);
  return {
    sources: joinSame(rows(sources, "").map((row) => ({ ...row, ...source(row.name) }))).slice(0, 6),
    systems: rows(systems, "Unknown").map((row) => ({ ...row, ...device(row.name) })),
    places: placeRows,
  };
}

// One list for both questions: regions by name where GoatCounter has them, countries by name where it does not.
// GoatCounter only keeps regions for the countries listed in its settings, and many mobile addresses give no region.
async function places(key, dayRange) {
  const countries = (await goatcounter(key, "/stats/locations", { ...dayRange, limit: 10 })).stats ?? [];
  // Each country needs its own request, so only the top 3 get split into regions; that keeps the dashboard inside GoatCounter's 4 requests a second.
  const split = countries.filter((country) => /^[A-Z]{2}$/.test(country.id ?? "")).slice(0, 3);
  const regionLists = await Promise.all(split.map((country) =>
    // 40 covers every state and union territory of India, the country with the most regions here.
    goatcounter(key, `/stats/locations/${country.id}`, { ...dayRange, limit: 40 }).catch(() => ({ stats: [] }))));
  const regionsOf = new Map(split.map((country, index) => [country.id, regionLists[index].stats ?? []]));

  const result = [];
  for (const country of countries) {
    const regions = (regionsOf.get(country.id) ?? []).filter((region) => region.name && region.name !== "(unknown)");
    const countryName = country.name || "Unknown";
    if (!regions.length) {
      result.push({ name: countryName, visitors: country.count ?? 0 });
      continue;
    }
    // Indian states stand alone, because India is where the customers are; other regions carry their country's name.
    const isIndia = country.id === "IN";
    for (const region of regions) result.push({ name: isIndia ? region.name : `${region.name}, ${countryName}`, visitors: region.count ?? 0 });
    const named = regions.reduce((total, region) => total + (region.count ?? 0), 0);
    if (country.count > named) result.push({ name: `${countryName}, ${isIndia ? "state" : "region"} unknown`, visitors: country.count - named });
  }
  return result.sort((first, second) => second.visitors - first.visitors).slice(0, 6);
}

function validDays(from, to) {
  if (!DAY_PATTERN.test(from ?? "") || !DAY_PATTERN.test(to ?? "")) return false;
  const today = istDay(new Date());
  return addDays(from, 0) === from && addDays(to, 0) === to && from <= to && to <= today && from >= addDays(today, -366);
}

const DEVICES = {
  Android: { name: "Android", icon: "android" },
  iOS: { name: "iPhone or iPad", icon: "apple" },
  macOS: { name: "Mac", icon: "apple" },
  Windows: { name: "Windows computer", icon: "computer" },
  Linux: { name: "Linux computer", icon: "computer" },
  "Chrome OS": { name: "Chromebook", icon: "computer" },
};

function device(name) {
  return DEVICES[name] ?? { name, icon: null };
}

// Instagram adds ?utm_source=ig to shared links, apps send their package name, and websites send their address; each becomes one plain name.
const SOURCES = [
  [/^(ig|instagram)$|instagram\.com|com\.instagram\./, "Instagram", "instagram"],
  [/^(fb|facebook)$|facebook\.com|^fb\.(com|me)|com\.facebook\./, "Facebook", "facebook"],
  [/^(wa|whatsapp)$|whatsapp\.com|^wa\.me|com\.whatsapp/, "WhatsApp", "whatsapp"],
  [/^(yt|youtube)$|youtube\.com|^youtu\.be|com\.google\.android\.youtube/, "YouTube", "youtube"],
  [/^(x|twitter)$|^(www\.)?(x|twitter)\.com|^t\.co\b/, "X", "x"],
  [/^telegram|^t\.me\b|org\.telegram\./, "Telegram", "telegram"],
  [/^google$|^(www\.)?google\.|googlequicksearchbox/, "Google", "google"],
  [/^email$|mail\.google\.com|com\.google\.android\.gm|mail\.yahoo\.com/, "Email", "email"],
];

function source(raw) {
  if (!raw) return { name: "Direct or an app", icon: "direct" };
  const text = raw.toLowerCase().replace(/^(https?:\/\/|android-app:\/\/)/, "");
  const match = SOURCES.find(([pattern]) => pattern.test(text));
  return match ? { name: match[1], icon: match[2] } : { name: raw, icon: "web" };
}

function joinSame(list) {
  const byName = new Map();
  for (const row of list) {
    const seen = byName.get(row.name);
    if (seen) seen.visitors += row.visitors;
    else byName.set(row.name, { ...row });
  }
  return [...byName.values()].sort((a, b) => b.visitors - a.visitors);
}

// GoatCounter takes whole hours and India is 5½ hours ahead of UTC, so a range spills 30 minutes into the next day; pick the days asked for by date, not by position.
function pickDays(response, firstDay, days) {
  const byDay = new Map((response.stats ?? []).map((stat) => [stat.day, stat.daily ?? 0]));
  return Array.from({ length: days }, (_, index) => {
    const day = addDays(firstDay, index);
    return { day, visitors: byDay.get(day) ?? 0 };
  });
}

function hoursOn(response, day) {
  return response.stats?.find((stat) => stat.day === day)?.hourly ?? [];
}

function istHour(date) {
  return new Date(date.getTime() + IST_OFFSET_MS).getUTCHours();
}

function sum(numbers) {
  return numbers.reduce((total, value) => total + value, 0);
}

function istDay(date) {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(day, count) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10);
}

function istStart(day) {
  return nextHour(new Date(Date.parse(`${day}T00:00:00Z`) - IST_OFFSET_MS));
}

function rows(response, blankName) {
  return (response.stats ?? []).map((stat) => ({ name: stat.name || blankName, visitors: stat.count ?? 0 }));
}

// GoatCounter allows 4 requests a second and the dashboard makes up to 9, so a refused request waits for the limit to reset and tries again.
async function goatcounter(key, path, params, attempt = 1) {
  const response = await fetch(`${GOATCOUNTER}${path}?${new URLSearchParams(params)}`, {
    headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
  });
  if (response.status === 429 && attempt < 4) {
    const waitSeconds = Number(response.headers.get("X-Rate-Limit-Reset")) || 1;
    await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000 + 100));
    return goatcounter(key, path, params, attempt + 1);
  }
  if (!response.ok) throw new Error(`GoatCounter ${path} answered ${response.status}: ${await response.text()}`);
  return response.json();
}

function nextHour(date) {
  const hour = new Date(date);
  hour.setUTCMinutes(0, 0, 0);
  return hour < date ? new Date(hour.getTime() + HOUR_MS) : hour;
}

// Checks the token Cloudflare Access signs for each logged-in request: right signature, right application, not expired.
export async function hasAccess(request, env) {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return false;

  const [encodedHeader, encodedPayload, encodedSignature] = token.split(".");
  if (!encodedSignature) return false;
  try {
    const header = JSON.parse(base64UrlText(encodedHeader));
    const payload = JSON.parse(base64UrlText(encodedPayload));
    const issuer = `https://${env.ACCESS_TEAM_DOMAIN}`;

    const certs = await fetch(`${issuer}/cdn-cgi/access/certs`).then((response) => response.json());
    const jwk = certs.keys?.find((candidate) => candidate.kid === header.kid);
    if (!jwk || header.alg !== "RS256") return false;

    const publicKey = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const signed = new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`);
    const validSignature = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, base64UrlBytes(encodedSignature), signed);

    const audiences = [].concat(payload.aud);
    return validSignature && payload.iss === issuer && audiences.includes(env.ACCESS_AUD) && payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

function base64UrlBytes(text) {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

function base64UrlText(text) {
  return new TextDecoder().decode(base64UrlBytes(text));
}
