# Visitor dashboard

A private dashboard for the visitor counts GoatCounter collects on the home page. It runs as a Cloudflare Worker. GitHub Pages does not publish this folder.

- Cloudflare Access asks for your email before the page opens.
- The Worker also checks the signed Access token itself, so the data stays closed if Access is ever turned off.
- The GoatCounter API key lives only in the Worker, as a secret named `GOATCOUNTER_KEY`. It needs only the permission to read statistics.

## Deploy

```sh
cd _worker/stats && npx wrangler deploy && npx wrangler secret put GOATCOUNTER_KEY
```

`stats/wrangler.toml` needs `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` from Cloudflare Access. Without them the dashboard refuses every request.
