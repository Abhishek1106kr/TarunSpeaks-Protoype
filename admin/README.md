# TarunSpeaks admin

CRM and admin panel for the TarunSpeaks team: enquiries from the company site (`nextjs/`) and speaking invitations from the portfolio (`personalwebsite/`), a vector knowledge base, six built-in agents, and an MCP server for outside agents (Claude Code, Codex).

Next.js 16, TypeScript, Postgres with pgvector, Drizzle. Port 3300.

## Run locally (Windows, Git Bash)

```bash
cd admin
cp .env.example .env            # then set INTAKE_SECRET (and ANTHROPIC_API_KEY for Ask and the built-in agents)
docker compose up -d            # pgvector/pgvector:pg17 on localhost:5433
npm install
npm run db:migrate
npm run create-admin -- --email you@example.com --name "Your Name"   # prompts for a password, or set ADMIN_PASSWORD
npm run ingest                  # builds the knowledge base from the repo (local embeddings, no key)
npm run dev                     # http://localhost:3300
```

Checks: `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` (the end-to-end tests run against the dev server and skip when it is not up).

## Connect the website forms

Both sites already POST every submission as JSON to `CONTACT_WEBHOOK_URL`. Set it on both Vercel projects, then redeploy:

```
CONTACT_WEBHOOK_URL=https://<admin-domain>/api/intake?key=<INTAKE_SECRET>
```

The `?key=` form is weaker than a header (URLs can land in logs); a sender that can set headers should use `Authorization: Bearer <INTAKE_SECRET>`. Contacts are deduped by email; a bare email capture from someone with an open lead becomes a note on that lead.

## Connect an agent

Create a connection on the Agents page (scopes `knowledge:read`, `crm:read`, `crm:write`, optional approval for writes). The token is shown once; only its hash is stored.

- Claude Code: `claude mcp add --transport http tarunspeaks https://<admin-domain>/api/mcp --header "Authorization: Bearer <token>"`
- Codex: `codex mcp add tarunspeaks --url https://<admin-domain>/api/mcp --bearer-token-env-var TARUNSPEAKS_MCP_TOKEN`, then set `TARUNSPEAKS_MCP_TOKEN` in the environment Codex runs in.

## Built-in agents

Enquiry triage, Programme matcher, Follow-up, Keynote coordinator, Brand and fact checker, Weekly digest. They run on the Claude API only when `ANTHROPIC_API_KEY` is set, use the same tool layer as MCP (`lib/tools.ts`), and propose writes to the Approvals queue by default. Prompts are editable per agent.

Schedules: in development an in-process timer checks every five minutes. In production, call `POST /api/cron/agents` with `Authorization: Bearer <CRON_SECRET>`; `vercel.json` schedules it hourly on Vercel, and the route decides what is due (Follow-up daily 09:00 IST, digest Mondays 09:00 IST).

## Website content

Both sites' content (`nextjs/data`, `personalwebsite/data`) is editable from the panel. Every edit is a change request; it goes live only after an approver approves it (spec: `docs/superpowers/specs/2026-12-11-site-cms-design.md`).

- Seed once, after each site has its `cms/defaults.json` (`npm run cms:export` in the site folder): `npm run cms:seed`. It only adds documents that do not exist yet, so published edits survive a re-seed; `npm run cms:seed -- --force` overwrites them with the defaults (`--site brand|portfolio` for one site).
- Approvers: `OWNER_EMAIL` (comma separated), else every admin. They get an email with the differences and a single-use review link valid for 7 days (`/review/<id>`); signed-in admins can also decide in the panel. Without `RESEND_API_KEY` the mail is stored as "logged" in the Outbox instead of being sent.
- Publishing: with `BRAND_LOCAL_DIR` / `PORTFOLIO_LOCAL_DIR` set, approving writes `<site>/data/cms.json` directly (local development). In production set `BRAND_DEPLOY_HOOK_URL` / `PORTFOLIO_DEPLOY_HOOK_URL`; the site's build reads `GET /api/public/sites/<brand|portfolio>/content` with `Authorization: Bearer <CMS_READ_KEY>`.
- If someone changes a document while another request on it waits, approving the older request marks it superseded instead of overwriting the newer content.
- Agents: MCP tools `list_site_documents`, `get_site_document` (scope `site:read`) and `propose_site_change` (scope `site:propose`) follow the same approval path.

## Enquiry emails

Every submission that reaches `POST /api/intake` (brand contact form, portfolio invite form, email sign-ups) is emailed, after the response is sent, to the recipients in Settings > Enquiry emails. Admins edit the list; staff can see it. With no saved address it falls back to `OWNER_EMAIL`, else every admin. The email lists every submitted field (including the contact form's preferred way to talk and best time to call), links to the inbox item, and sets Reply-To to the enquirer. It goes through Resend when `RESEND_API_KEY` and `MAIL_FROM` are set; otherwise it is stored as "logged" on the Outbox page. A failed email never fails the intake request.

## Push notifications

Optional web push through Firebase Cloud Messaging. Set the seven variables in `.env.example` (five web-app config values, the Web Push VAPID public key, and `FIREBASE_SERVICE_ACCOUNT` with the service-account JSON, raw or base64). Until all are set, nothing is sent and Settings > Notifications says notifications are not set up.

- Each person opens Settings > Notifications in the browser they want alerts in and clicks Turn on (the browser asks for permission). "Send a test notification" checks delivery; the device list shows every browser with notifications on.
- What sends one: a website change proposed by anyone (to the approvers: `OWNER_EMAIL` users with an account, else every admin; opens Website > Changes), a new website enquiry (every admin; opens the inbox item), an agent's CRM write queued for approval (every admin; opens Approvals).
- The service worker is served by `app/firebase-messaging-sw.js/route.ts` from the public config. Messages are data-only, so the worker draws each notification once; while a panel tab is in front it shows as a toast instead.
- Tokens that FCM reports as unregistered or invalid are deleted on the next send. Browsers need HTTPS (localhost is fine); on iPhone and iPad the panel must be added to the Home Screen first.

## Production notes

- `DATABASE_URL` can be any Postgres with pgvector. Neon works. Supabase works too: enable the `vector` extension (Database > Extensions) before `npm run db:migrate`; with its transaction pooler (port 6543) prepared statements are turned off automatically (or set `DB_PREPARE=false`). Run `npm run db:migrate` against it.
- The Re-index button reads the repo from `KNOWLEDGE_ROOT`. Where the repo is not on disk (most serverless hosts), run `npm run ingest` from a checkout with `DATABASE_URL` set to production.
- Rate limits (intake, MCP, sign-in) are in memory, per process. On several instances, put a shared store behind `lib/ratelimit.ts`.
