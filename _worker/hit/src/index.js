// Passes home-page visits on to GoatCounter from Cloudflare, so ad blockers that block goatcounter.com still let the visit through.
const GOATCOUNTER = "https://zvi.goatcounter.com/api/v0/count";
const ALLOWED_ORIGINS = ["https://zainventures.in", "https://www.zainventures.in"];
const MAX_FIELD_LENGTH = 500;

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin");
    if (!ALLOWED_ORIGINS.includes(origin)) return new Response(null, { status: 403 });

    const cors = { "Access-Control-Allow-Origin": origin, "Vary": "Origin" };
    if (request.method !== "POST") return new Response(null, { status: 405, headers: cors });

    let visit;
    try {
      visit = JSON.parse(await request.text());
    } catch {
      return new Response(null, { status: 400, headers: cors });
    }
    if (!isText(visit.path) || !visit.path.startsWith("/")) return new Response(null, { status: 400, headers: cors });

    const hit = {
      path: visit.path,
      ref: isText(visit.ref) ? visit.ref : "",
      query: isText(visit.query) ? visit.query : "",
      // GoatCounter builds its daily visitor hash from these two, so unique counts stay correct.
      ip: request.headers.get("CF-Connecting-IP") ?? "",
      user_agent: request.headers.get("User-Agent") ?? "",
    };

    // Answer the visitor at once; the call to GoatCounter finishes in the background.
    ctx.waitUntil(send(hit, env.GOATCOUNTER_KEY));
    return new Response(null, { status: 204, headers: cors });
  },
};

function isText(value) {
  return typeof value === "string" && value.length <= MAX_FIELD_LENGTH;
}

async function send(hit, key) {
  const response = await fetch(GOATCOUNTER, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
    body: JSON.stringify({ hits: [hit] }),
  });
  if (!response.ok) console.error("GoatCounter refused the visit", response.status, await response.text());
}
