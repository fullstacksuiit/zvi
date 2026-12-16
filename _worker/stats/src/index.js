// The private visitor dashboard. Cloudflare Access logs you in; the GoatCounter key never leaves this Worker.
import { DASHBOARD } from "./dashboard.js";

const GOATCOUNTER = "https://zvi.goatcounter.com/api/v0";
const RANGES = [7, 30, 90];
const DAY_MS = 86_400_000;
const IST_OFFSET_MS = 330 * 60_000;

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
      try {
        return Response.json(await summary(days, env.GOATCOUNTER_KEY), { headers: PRIVATE });
      } catch (error) {
        console.error(error);
        return Response.json({ error: "GoatCounter did not answer" }, { status: 502, headers: PRIVATE });
      }
    }
    return new Response("Not found", { status: 404 });
  },
};

const PRIVATE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

async function summary(days, key) {
  // Periods start at midnight in India, so each bar is one whole calendar day and the two periods line up day by day.
  const now = new Date();
  const firstMidnight = istMidnight(now).getTime() - (days - 1) * DAY_MS;
  const end = nextHour(now);
  const start = nextHour(new Date(firstMidnight));
  const previousStart = nextHour(new Date(firstMidnight - days * DAY_MS));
  const range = { start: start.toISOString(), end: end.toISOString() };

  const [current, previous, sources, systems, countries, regions] = await Promise.all([
    goatcounter(key, "/stats/total", range),
    goatcounter(key, "/stats/total", { start: previousStart.toISOString(), end: start.toISOString() }),
    goatcounter(key, "/stats/toprefs", { ...range, limit: 6 }),
    goatcounter(key, "/stats/systems", { ...range, limit: 6 }),
    goatcounter(key, "/stats/locations", { ...range, limit: 6 }),
    // States inside India say more about a Rourkela–Patna bus than countries do; the list falls back to countries if this is empty.
    goatcounter(key, "/stats/locations/IN", { ...range, limit: 6 }).catch(() => ({ stats: [] })),
  ]);

  const states = rows(regions, "Unknown");
  return {
    days,
    total: current.total ?? 0,
    previous: previous.total ?? 0,
    daily: lastDays(current, days),
    previousDaily: lastDays(previous, days),
    sources: rows(sources, "Direct or an app"),
    systems: rows(systems, "Unknown").map((row) => ({ ...row, name: DEVICE_NAMES[row.name] ?? row.name })),
    places: states.length ? states : rows(countries, "Unknown"),
    placesAre: states.length ? "states" : "countries",
  };
}

const DEVICE_NAMES = { iOS: "iPhone or iPad", macOS: "Mac", Windows: "Windows computer", Linux: "Linux computer" };

// GoatCounter takes whole hours and India is 5½ hours ahead of UTC, so a range can spill 30 minutes into the day before; keep only the days asked for.
function lastDays(response, days) {
  return (response.stats ?? []).slice(-days).map((stat) => ({ day: stat.day, visitors: stat.daily ?? 0 }));
}

function istMidnight(date) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - IST_OFFSET_MS);
}

function rows(response, blankName) {
  return (response.stats ?? []).map((stat) => ({ name: stat.name || blankName, visitors: stat.count ?? 0 }));
}

// GoatCounter allows 4 requests a second and the dashboard makes 6, so a refused request waits for the limit to reset and tries again.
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
  return hour < date ? new Date(hour.getTime() + 3_600_000) : hour;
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
