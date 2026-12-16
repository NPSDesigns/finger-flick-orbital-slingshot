# Orbital Slingshot analytics — Cloudflare Free

Production Worker: https://orbital-slingshot-analytics.pnangled.workers.dev
Private dashboard: https://orbital-slingshot-developer.prosperousgeranium5.chatgpt.site

The Worker and database were created in Cloudflare. To finish dashboard access, add DASHBOARD_TOKEN as a Worker secret (at least 32 random characters). The instructions below also support a fresh deployment.

The game and developer.html remain on GitHub Pages. The dashboard loads only aggregate data from a separate Worker; it requires a private dashboard token. The Worker accepts bounded public telemetry from the game origin, but a determined caller can spoof analytics. Do not treat these counts as audited statistics.

## Setup (Cloudflare account required)

1. Sign into Cloudflare on the Free Workers plan. In a local clone of this repository, open a terminal in analytics/. Install Node.js if needed.
2. Run npx wrangler login, then npx wrangler d1 create orbital-slingshot-analytics. Copy the database_id from the result into wrangler.toml.
3. Run npx wrangler d1 execute orbital-slingshot-analytics --remote --file=schema.sql.
4. Run npx wrangler deploy. Copy the HTTPS Worker origin (no trailing slash).
5. Generate a random private token of at least 32 characters (for example, openssl rand -hex 32). Run npx wrangler secret put DASHBOARD_TOKEN and enter the token when prompted. Keep it in your password manager; never put it in GitHub or chat.
6. Set window.ORBITAL_ANALYTICS_ENDPOINT in analytics-config.js to the Worker origin, commit the change, and let GitHub Pages deploy.
7. Open developer.html from the live GitHub Pages site, enter the Worker URL and private token, and Connect. Check that it shows zero visits. In the game, start a level (analytics are enabled by default unless disabled by the player or browser). Refresh the dashboard after 10 seconds.

## Privacy and limitations
- Gameplay statistics are enabled by default. Players can disable collection in Settings; this stores only a local opt-out preference. Global Privacy Control and Do Not Track are respected. No advertising or tracking cookies, stable identifiers, email, name, geolocation, or user agent is added to the payload. The hosting provider necessarily processes network requests; Worker invocation logs must remain disabled. Review provider retention and applicable privacy requirements, especially for games played by children.
- Only daily aggregate rows are retained in D1. No raw event logs or player histories are stored by the app.
- Visits are not unique people. Reliability is best-effort, particularly for close/navigation, network failure, and blocked requests. No retries on ambiguous writes to avoid double counts.
- The dashboard data endpoint checks a secret bearer token; the UI itself and the public collector URL are not secrets.
- If abuse becomes a problem, add provider rate limiting; the collector validates event shape but does not authenticate players. Keep the account on the Free plan if you do not want overage charges.
- To disable collection globally, blank analytics-config.js and deploy. To delete telemetry, execute DELETE FROM gameplay; against D1 after reviewing the consequences.
