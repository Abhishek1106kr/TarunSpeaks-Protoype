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

## Google Calendar

Settings > Google Calendar connects one Google account for the whole panel (an admin does it once). After that:

- **Schedule a meeting** from the Calendar page or from a lead (the lead's email is filled in as a guest). Pick a start time (in `APP_TIMEZONE`), a length, guests and, optionally, a Google Meet link. The meeting is saved in the panel and added to the connected Google Calendar; Google emails every guest an invitation.
- **Change or cancel** it on its meeting page: guests get an updated invitation or a cancellation. A note is added to the lead's timeline either way.
- **Two-way:** the panel's calendar also shows the Google calendar's own events (dashed marker, opening in Google), and a meeting moved or cancelled in Google is updated in the panel the next time the calendar is opened.
- Without a connection, meetings are kept in the panel only; saving one again after connecting adds it to Google.

The refresh token is encrypted (AES-256-GCM, key from `GOOGLE_TOKEN_KEY` or the client secret) and stays on the server. Disconnect revokes it at Google.

Google Cloud setup (same OAuth client as "Continue with Google"):

1. APIs & Services > Library: enable **Google Calendar API**.
2. OAuth consent screen > Data access (scopes): add `https://www.googleapis.com/auth/calendar.events`. While the app is in "Testing", add the connecting Google account under Test users.
3. Credentials > your Web client > Authorised redirect URIs: add `{APP_URL}/api/google-calendar/callback` (local: `http://localhost:3300/api/google-calendar/callback`), next to `{APP_URL}/api/auth/google/callback`.
4. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, restart, then Settings > Google Calendar > Connect Google Calendar.

## Coupons and payments

**Coupons** (sidebar, under Pipeline) holds scholarship codes for Roadmap to Digital Marketing 2.0 (fee ₹97,000).

- **New code:** type a code (letters, numbers, dashes; unique whatever the case) or press Generate for an `RMDM-XXXX-XXXX` code without look-alike characters. Set ₹ off or % off (worked out from the fee and rounded down, never below ₹1 or above the fee), an optional expiry date (valid to the end of that day, India time), how many uses, and an internal note.
- **Who gets it:** pick people from the CRM, type emails, or both; or let anyone with the code use it. A person's page has a **Give a code** button that opens the form with them already chosen.
- **Email:** "Email the code now" (on by default) sends each person the standard email with their code, discount, expiry, an optional personal message and an **Enrol with your code** button to `{BRAND_SITE_URL}/courses/enrol?code=CODE`. Each send is recorded per person (date and count) and noted on their timeline. Without `RESEND_API_KEY` the emails go to the Outbox. The code's page can resend to one person or everyone, add people, disable or enable it, and delete it while unused.
- **Use:** the brand site checks a code before checkout with `POST /api/public/coupons/validate?key=<INTAKE_SECRET>` and body `{ code, email }`. It answers `{ ok: true, code, offRupees, label }`, or `{ ok: false, reason }` with `not_found`, `expired`, `used_up`, `not_for_you` or `disabled`. A bad key gets 401; checks are limited to 30 a minute per IP. When a verified payment arrives with `couponCode`, the code's use is counted once per Razorpay payment ID and shown under "Payments with this code".

**Settings > Payments** shows the Razorpay account and merchant IDs (admins can change them). They identify the account and are not secret. The checkout keys stay on the website (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`); the admin never stores the key secret.

## Production notes

- `DATABASE_URL` can be any Postgres with pgvector. Neon works. Supabase works too: enable the `vector` extension (Database > Extensions) before `npm run db:migrate`; with its transaction pooler (port 6543) prepared statements are turned off automatically (or set `DB_PREPARE=false`). Run `npm run db:migrate` against it.
- The Re-index button reads the repo from `KNOWLEDGE_ROOT`. Where the repo is not on disk (most serverless hosts), run `npm run ingest` from a checkout with `DATABASE_URL` set to production.
- Rate limits (intake, MCP, sign-in) are in memory, per process. On several instances, put a shared store behind `lib/ratelimit.ts`.

## Deploy to Vercel

The panel is a separate Vercel project from the two sites, built from this repo with **Root Directory `admin`** (framework Next.js; `vercel.json` sets `npm ci`, `npm run build` and the daily agent cron at 04:00 UTC, which works on the Hobby plan). Functions stay well under the size limit: only the Linux x64 ONNX runtime is shipped, and the embedding model is downloaded to `/tmp` on first use.

1. **Database (Supabase).** Enable the `vector` extension. Use the **session pooler** connection string (port 5432, user `postgres.<project-ref>`, `?sslmode=require`; percent-encode special characters in the password, e.g. `@` as `%40`) and set `DB_POOL_MAX=5`. From a checkout, with `DATABASE_URL` pointing at it: `npm run db:migrate`, `npm run create-admin -- --email ... --name ...`, `npm run cms:seed`, `npm run ingest`.
2. **Create the Vercel project** (Import the GitHub repo, Root Directory `admin`) and set these environment variables for Production:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Supabase session pooler string (see step 1) |
| `DB_POOL_MAX` | `5` |
| `APP_URL` | the panel's public URL, e.g. `https://admin.tarunspeaks.in` (no trailing slash) |
| `INTAKE_SECRET` | random, 32+ characters (`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`) |
| `CMS_READ_KEY` | random, 16+ characters; the same value goes on both sites |
| `CRON_SECRET` | random, 16+ characters (Vercel cron sends it automatically) |
| `OWNER_EMAIL` | who approves website changes (comma separated) |
| `RESEND_API_KEY`, `MAIL_FROM` | Resend key, and a sender on a domain verified in Resend |
| `BRAND_DEPLOY_HOOK_URL`, `PORTFOLIO_DEPLOY_HOOK_URL` | each site's Deploy Hook (site project > Settings > Git > Deploy Hooks) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in and Google Calendar |
| `ANTHROPIC_API_KEY` | optional: Ask and the built-in agents |
| `NEXT_PUBLIC_FIREBASE_*` (6), `FIREBASE_SERVICE_ACCOUNT` | optional: push notifications |
| `APP_TIMEZONE` | `Asia/Kolkata` (default) |
| `BRAND_SITE_URL` | the brand site's address, e.g. `https://tarunspeaks.in`, used for the enrol link in code emails (defaults to that in production, `http://localhost:3000` in development) |
| `KNOWLEDGE_REPO_URL` | optional: `https://github.com/<owner>/<repo>` for source links |

Leave `BRAND_LOCAL_DIR`, `PORTFOLIO_LOCAL_DIR` and `AGENT_SCHEDULER` unset in production.

3. **Google:** add `{APP_URL}/api/auth/google/callback` and `{APP_URL}/api/google-calendar/callback` as authorised redirect URIs (see Google Calendar above).
4. **Both site projects** (TarunSpeaks with Root Directory `nextjs`, Tarun Makhija with Root Directory `personalwebsite`), then redeploy each:

| Variable | Value |
|---|---|
| `CONTACT_WEBHOOK_URL` | `{APP_URL}/api/intake?key=<INTAKE_SECRET>` |
| `CMS_URL` | `{APP_URL}` |
| `CMS_READ_KEY` | the same value as on the panel |

**Course payments (brand site, Razorpay).** The brand site posts each verified payment to the same `CONTACT_WEBHOOK_URL` (`source: 'Course payment'`); the panel records it once per Razorpay payment ID (the checkout confirmation and the webhook both send it), marks the buyer's open lead won (or adds a won lead), puts it in the Inbox as a payment and sends the enquiry email and push notification. On the brand site project also set:

| Variable | Value |
|---|---|
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay Dashboard > Account & Settings > API keys (live keys in production) |
| `RAZORPAY_WEBHOOK_SECRET` | the secret you type when adding the webhook below |
| `COURSE_SCHOLARSHIP_CODES` | scholarship codes as `CODE=rupees` pairs, e.g. `MERIT1000=1000,EARLY500=500` |

In Razorpay > Webhooks, add `https://<brand-site>/api/payments/razorpay` with the event `payment.captured`.

5. **Check:** sign in, send a test enquiry from each site (it appears in the Inbox and is emailed), make a test course payment in Razorpay test mode (one Inbox payment, even though it is delivered twice; with a scholarship code it is counted once on the Coupons page), approve a small website change (the site rebuilds through its deploy hook), and connect Google Calendar.

The Re-index button needs the repo on disk, which serverless hosts do not have: re-run `npm run ingest` from a checkout (with the production `DATABASE_URL`) after content changes.
