# Visitor counting

Two Cloudflare Workers. GitHub Pages does not publish this folder.

- `hit/` — the relay. The home page sends each visit here, and the Worker passes it on to GoatCounter with the visitor's IP address and browser, so ad blockers that block goatcounter.com do not stop the count. It accepts visits only from zainventures.in.
- `stats/` — the private dashboard. Cloudflare Access asks for your email before it opens. The Worker also checks the signed Access token itself, so the data stays closed if Access is ever turned off.

Each Worker keeps its GoatCounter API key as a secret named `GOATCOUNTER_KEY`. The relay's key needs only the permission to count pageviews. The dashboard's key needs only the permission to read statistics.

## Deploy

```sh
cd _worker/hit   && npx wrangler deploy && npx wrangler secret put GOATCOUNTER_KEY
cd _worker/stats && npx wrangler deploy && npx wrangler secret put GOATCOUNTER_KEY
```

`stats/wrangler.toml` needs `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` from Cloudflare Access. Without them the dashboard refuses every request.
