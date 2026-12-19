# Public deployment

Published December 14, 2026 using Sites.

Public URL: https://daari-india-journeys.rightfield32.chatgpt.site

Site ID: `appgprj_6b1fb64db1348191b7b7da8dda5f64b2`
Version: 2
Deployment: `appgdep_6b1fb8b451d88191b3558b03c9ef922f`
Source commit: `4bf87ad82d82515f01c4595ec3b01fbc2d98d21b`

Deployable source is in `hosting/daari/`, with its own Git repository and `.openai/hosting.json`. The Cloudflare Worker embeds only allowlisted public web assets. Hosted feedback uses a provisioned D1 database; migrations are in `hosting/daari/drizzle/`. Local `server.mjs` continues to use local JSONL storage. Neither backend receives trusted contacts or SOS drafts.

For updates, build the root app, run `node hosting/daari/scripts/sync-source.mjs`, then use the Sites source workflow to build, test, package, push and deploy the same Site. Preserve the Site ID and public audience. Do not upload `data/private/`, signing keys, node_modules or native build directories. The hosted worker test covers static assets, city search, explicit transit coverage, validation and the database insert contract. Rate limiting is process-local and requires stronger shared controls before substantial traffic.

This publishes the web app and API backend. It does not publish Android/iOS to app stores or establish physical-device alarm reliability. Live transit, general address geocoding, automated hospital messages and ambulance dispatch remain unconnected. Existing sample/offline features and SOS handoff boundaries remain unchanged.
