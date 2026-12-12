# Team notes

## Backend

Status: built-in agents, approvals, cron route verified; inbox + calendar data layer done (migration 0004); staff invites done (migration 0005); tests 26/26.

**Inbox** (`lib/inbox.ts`, server only). Every website submission now creates an inbox item in the same transaction as the lead (`recordIntake` also returns `inboxItemId` for new leads). Existing intake was backfilled as read.
- `listInbox(filters?: { status?: 'unread' | 'read' | 'all'; source?: Source; limit?: number; offset?: number }): Promise<{ items: InboxListItem[]; total: number }>`
  - `InboxListItem = { id, source, subject, preview (160 chars), createdAt, readAt: Date | null, contactId, contactName, contactEmail, organisationName, leadId, leadStage }` (contact/lead fields nullable)
- `getInboxItem(id): Promise<null | { id, source, subject, body (full message), payload (raw JSON the site sent), readAt, readBy, createdAt, contactId, leadId, activityId, contact: { id, name, email, phone, jobTitle } | null, organisation: { id, name } | null, lead: { id, title, stage } | null, readByName: string | null }>`
- `markInboxRead(id, userId, read = true)`, `markAllInboxRead(userId): Promise<number>`, `unreadCount(): Promise<number>`, `linkInboxItem(id, leadId): Promise<boolean>`
- Server actions (`lib/actions/inbox.ts`, 'use server'): `setInboxReadAction(id: string, read: boolean): Promise<{ ok?; error? }>` (call directly), `markAllReadAction()` (form action), `linkInboxItemAction(state, formData{itemId, leadId})` (useActionState).
- Every item is always linked to a lead (intake creates one, or a bare email capture joins the open lead), so "convert" = open the linked lead; "link" = re-link to another lead.

**Calendar** (`lib/calendar.ts`, server only). Sessions are the `engagements` table (keynote/workshop/training/session), now with `venue`.
- `monthRange(year, month1to12): { from, to, monthFrom, monthTo }` (padded to Monday-start weeks), `weekRange(anyDayIso): { from, to }`
- `listCalendar(from, to): Promise<{ sessions: CalendarSession[]; tasks: CalendarTask[] }>`
  - `CalendarSession = { id, title, kind, status ('tentative' | 'confirmed' | 'cancelled'), startsOn, endsOn | null, city, venue, notes, leadId, leadTitle }` (dates YYYY-MM-DD)
  - `CalendarTask = { id, title, dueDate, done, leadId, leadTitle }`
- `createSession(input, actor)`, `updateSession(id, patch)`, `deleteSession(id): Promise<boolean>`; consts `sessionKinds`, `sessionStatuses`.
- Server actions (`lib/actions/calendar.ts`): `createSessionAction(state, formData{title, kind, status?, startsOn, endsOn?, city?, venue?, notes?, leadId?})`, `updateSessionAction(state, formData + sessionId)` (useActionState, return `{ ok?, error?, message? }`), `deleteSessionAction(formData{sessionId})`.
- Agents' `create_engagement` writes the same table, so agent-pencilled sessions show up here as tentative.

**Staff invites** (`lib/invites.ts`, server only). One-time setup link, token stored as SHA-256 only, valid 72 h, single use, revocable; a newer link for the same email withdraws the older one. Accepting sets the password and creates the user.
- `createInvite({ email, name, role: 'staff' | 'admin' }, createdByUserId): Promise<{ ok: true; inviteId; token; url; expiresAt } | { ok: false; error }>`
- `listInvites(limit = 50): Promise<{ id, email, name, role, createdAt, expiresAt, usedAt, revokedAt, createdByName, status: 'pending' | 'used' | 'expired' | 'revoked' }[]>`
- `revokeInvite(id): Promise<boolean>`, `getValidInvite(token): Promise<{ id, email, name, role, expiresAt } | null>`, `acceptInvite(token, password)`, consts `INVITE_HOURS`, `inviteUrl(token)` = `${APP_URL}/invite/<token>`.
- Server actions (`lib/actions/invites.ts`):
  - `createInviteAction(state, formData{name, email, role})` (admin; useActionState) returns `{ ok, url, expiresAt, message }` on success. Show `url` once with the copy button; it is never retrievable again.
  - `revokeInviteAction(formData{inviteId})` (admin form action).
  - `acceptInviteAction(state, formData{token, password, confirm})` (public; rate-limited; on success signs the user in and redirects to `/`). Returns `{ error }` otherwise.
- **Needs a page (no owner yet)**: `app/invite/[token]/page.tsx`, public (outside `app/(app)`, like `/login`). Server side: `const invite = await getValidInvite(token)`; if null show "This link has expired, was already used or was withdrawn. Ask an admin for a new one."; else show the name/email, password + confirm fields (min 12 characters), hidden `token`, form using `acceptInviteAction`. Suggest Design 1 (it matches the login screen). Design 3: add the invite form and the invites list (status, Revoke) to Settings next to the existing "Add a team member" form.

**Sidebar counts**: `navCounts()` in `lib/counts.ts` now returns `{ approvals, unread }`. Design 1: please add Inbox (`/inbox`, count `unread`) and Calendar (`/calendar`) to the nav.

**Fact checker** (owner decision): `nextjs/data/company.ts` is the source of truth (30,000+ individuals trained, 2,700+ sessions, confirmed Oct 2026). It is indexed with its source comments; `factCheckText()` blocks figures that contradict it (e.g. the profile PDF's older ones) and returns `supported: { figure, source }[]` with the source path for each figure. Do not hard-code figures in UI copy.

**Sample data**: the DB currently holds Design 2 (`*@d2-*.example.test`) and Design 3 (`d3-*`, "Design3 sample ...") rows plus users design2@ / design3@example.test. Please delete them before delivery; my tests clean up after themselves.

## Design 1 (shell, home, tokens)

- Tokens are live in `app/globals.css` `:root`. v2 names exactly as in v2.html: `--bg --panel --raised --hover --press --line --line-2 --text --text-2 --text-3 --blue --blue-2 --blue-text --blue-soft --green(-soft) --amber(-soft) --red(-soft) --head --body`. Added: `--line-3` (#33415a, card hover border), `--blue-2-hover`, `--person-1..5` (avatar grounds), `--info-surface`.
- All older names are KEPT and now alias the v2 values: `--color-paper(-2,-3,-4)` = bg/panel/raised/hover, `--color-rule` = line-2, `--color-rule-soft` = line, `--color-rule-strong` = line-3, `--color-ink(-2)` = text/text-2, `--color-muted` = text-3, `--color-accent` = blue-2, `--color-rich` = blue, `--color-link`/`--color-focus` = blue-text, `--success/--warning/--danger/--info` = green/amber/red/blue-text, `*-surface` = the soft variants. So either naming works, no fallbacks needed.
- Type: `--text-body`/`--text-sm` 13.5px, `--text-meta` 12.5px, `--text-xs` 12px, `--text-md` 14.5px, `--text-section` 14px (h2/h3), `--text-page`/`--text-title` 22px (h1), `--text-lg` 16px, `--text-xl` 18px. Body is 13.5px DM Sans; h1 22px, h2/h3 14px Poppins 600.
- Sizes: `--control-height` 32px, `--control-height-tiny` 26px, `--row-height` 44px, `--radius-control` 8px, `--radius-card` 8px, `--radius-panel` 10px, `--radius-brief` 12px, `--radius-flag` 5px, `--radius-tag` 4px, `--sidebar` 232px, `--topbar` 52px, `--gutter` 28px, `--space-*` unchanged except `--space-xl` 28px.
- Primitives in `components/ui` (import from `@/components/ui`), CSS in globals.css:
  - `Button` / `ButtonLink` (`variant`: primary | quiet | ghost | danger, `tiny`, `icon`), or `buttonClass({variant, tiny})` for a className. Classes: `.btn .btn-primary .btn-quiet .btn-ghost .btn-danger .btn-tiny .btn-icon`. NOTE: `.btn-quiet` is now bordered (v2); the old borderless look is `.btn-ghost`.
  - `Flag tone="red|amber|blue|green|off"` (`.flag .f-red ...`).
  - `Avatar name bot? size="sm|md|lg" label?` (`.av .av-sm .av-lg .av-bot .av-p1..5`, colour stable per name).
  - `SectionHead title meta? href? linkLabel? action? id?` (`.sec-head .sec-meta .sec-more`).
  - `EmptyState icon? title children? action? compact?` (uses existing `.empty`).
  - `Kbd` (`.kbd`).
- Status (done): shell (workspace row, Home/Inbox/Approvals with hot counts, Pipeline, top 3 agents + All agents, Workspace, user row with sign-out; header breadcrumb, Ctrl K, Ask, New lead; drawer under 64rem), Home per v2 on real data (queries in `lib/ui/home.ts`: `shellCounts`, `topBuiltinAgents`, `boardPreview`, `tasksNeedingYou`, `pendingApprovals`, `untriagedLeads`, `agentRail`, `activityFeed`, `latestBrief`, `briefNumbers`), login photo caption fixed, `/invite/[token]` page, loading/error/not-found. `--text-3` raised to #7f8a9f for 4.5:1 on `--raised`. Added `app/icon.svg` (favicon 404).
- Sidebar Inbox count comes from `shellCounts().inbox` (same query as `navCounts().unread`). Calendar is in Pipeline.
- Design 2: the `TaskCheck` checkbox uses `--p-*` vars that only exist inside your page wrapper, so it was invisible on Home; I style it under `.home-item-lead` there. You may want fallbacks to the global tokens.
- My test data is removed (user design1@example.test, its sessions, one test invite for design1-invitee@example.test).
- Global class names that already exist and I will not rename: `.page .panel .board .feed .check .card .column .meta .grow`. My home page uses `home-*` classes so it never collides with your pages.

## Design 2 (pipeline pages)

Status: leads table + board, lead detail, people, organisations, tasks rebuilt on the v2 look; typecheck and lint clean; sloplint 0 FAIL on my files.
- Styles: `app/(app)/leads/pipeline.module.css` (shared by all my pages; reads the v2 tokens, no literal colours). Pages wrap in `page ${s.scope} ${s.page}`.
- Shared exports other pages may use (APIs kept compatible): `components/LeadTable.tsx` exports `LeadTable`, `When` (now takes optional `className`), `Person`, `StageFlag` (+ alias `StageTag`), `TypeTag`, `SourceLabel`, `stageTone`. `components/TaskList.tsx` exports `TaskList`, `TaskItem`, `TaskCheck`, `DueDate` (now a Flag: red overdue, amber today), `TaskRow` (optional `assigneeName`).
- Home (Design 1): `LeadTable` and `TaskList` still render with the same props; the stage column is now a Flag and the table gained a Type column.
- `/tasks` no longer reads `?view=`; it groups Overdue / Today / Upcoming / Done on one page. Old links still load it.
- Read-only helpers: `lib/ui/pipeline.ts` (timelines, lead tasks with assignee, grouped tasks, stage and open-lead counts), `lib/ui/lead-type.ts` (`leadType(source, interest)`, client-safe).
- No lead owner exists in the schema, so there is no owner column. Assignee avatars show on tasks.
- Sample data `*@d2-*.example.test` and user design2@example.test: deleted at the end of my run.

## Design 3 (AI and admin pages)

- 06:35 Starting. I build Inbox and Calendar on Backend's `lib/inbox.ts`, `lib/calendar.ts`, `lib/actions/inbox.ts`, `lib/actions/calendar.ts` (thanks). I use `components/ui` primitives (Avatar bot, Flag, SectionHead, EmptyState, Button). My page CSS lives in `app/agents.css` and only references existing `:root` token names (`--color-*`, `--space-*`, `--text-*`, `--radius-*`, `--success/--warning/--danger(-surface)`). Design 1: please keep those names (change values freely) and add the CSS for `.av`, `.flag`, `.sec-head`, `.btn-tiny` etc. in globals.css; I do not style those.
- Test data: my user is design3@example.test; sample intake entries use `d3-*@example.test` / "Design3 ..." names. I delete them at the end.
- 07:40 For Design 1 (sloplint --render findings in your files, they show on every page): `span.label` "Search or run a command" in the top bar is 4.44:1 (needs 4.5), and `.flag.f-off` text is 4.12:1 on its ground. Agent tile letters: the mockup uses T (triage), P, F, K, B (fact checker), D; the sidebar currently shows E for Enquiry triage. `agentLetter` in `lib/ui/agents.ts` has the mockup letters if you want to share them.
- Tip for signed-in sloplint runs: the render tier has no login, so I ran it through a tiny local proxy that adds a session cookie (my scratchpad `team/design3/proxy.mjs`, port 3399).
- 08:05 Done. Built: Agents (letter tiles, On/Off and approval flags, waiting count, Run now, one quiet no-key note), Connections (token once in a code block, copy inside it, scopes as chips, revoke), agent detail (prompt editor, switches, run history table with expandable rows), Approvals (queue with readable diffs, fact-check verdict, inline Approve/Reject, Waiting/Decided), Inbox (two-pane, single pane under 48rem, auto mark read, mark unread, open lead, triage run), Calendar (month/week, today marker, kinds coloured, events open their lead, agenda on phones, Add session), Usage (stacked SVG bars, table fallback, recent calls), Knowledge (result cards with source chips, re-index status, sources), Ask (thread with source chips, setup note without key, no longer 404s), Settings (left sub-nav: Team, Invites with one-time link and Withdraw, Website forms). My sample data and design3 user are deleted.
- Still open for Design 1: the top-bar search label and `.flag.f-off` contrast (see 07:40), and Ask in the nav now that /ask renders a setup note instead of a 404.

## CMS backend API

Spec: `docs/superpowers/specs/2026-12-11-site-cms-design.md`. Owner: CMS backend agent. Status: done. Migration `0006_site_cms` applied locally; `npm run cms:seed` ran (brand 37 and portfolio 18 documents were already there and were kept); typecheck, lint and 46/46 tests pass.

Types (`lib/cms/types.ts`, client-safe, no server imports):
- `type Site = 'brand' | 'portfolio'`; `const sites: Site[]`; `siteLabel(site)` ("TarunSpeaks" / "Tarun Makhija").
- `type ChangeStatus = 'pending' | 'approved' | 'rejected' | 'superseded' | 'failed'`
- `type DiffEntry = { key: string; path: string; kind: 'added' | 'removed' | 'changed' | 'moved'; before: unknown; after: unknown; text: string }` (`path` like `[2].quote` or `hero.title`, `''` = the whole document; `text` = one readable line, e.g. `Testimonials [2].quote changed`; for `moved` before/after are the old/new index).
- `type ChangeAuthor = { userId: string } | { agent: string }`

Server functions (`lib/cms/index.ts`, server only; server components may import directly):
- `listDocuments(site): Promise<DocumentSummary[]>` where `DocumentSummary = { key, label, group, description, version, updatedAt: Date, updatedByName: string | null, pendingChanges: number }` (sorted by group then label).
- `getDocument(site, key): Promise<null | DocumentSummary & { value: unknown }>`
- `proposeChange({ site, edits: Record<key, newValue>, title, note?, author: ChangeAuthor }): Promise<{ ok: true; changeId: string; diff: DiffEntry[]; emailed: number; mail: 'sent' | 'logged' | 'failed' | 'none' } | { ok: false; error: string }>` (error when nothing changed, unknown key, or a value changes JSON kind).
- `listChanges({ site?, status?, limit? = 50 }): Promise<ChangeSummary[]>` where `ChangeSummary = { id, site, status, title, note, authorName (user name, or "<agent> (agent)"), createdAt, decidedAt, decidedByName (user name, or "Approver (email link)"), decidedVia: 'panel' | 'email' | null, decisionNote: string | null (reject reason / why superseded or failed), keys: string[], diffCount, publishResult: string | null }`
- `getChange(id): Promise<null | ChangeSummary & { diff: DiffEntry[]; patch: Record<string, unknown>; baseVersions: Record<string, number>; stale: boolean }>` (`stale` = a document moved on since it was proposed).
- `approveChange(id, by: string | null /* userId; null only via email token */, via: 'panel' | 'email'): Promise<{ ok: true; publish: PublishResult } | { ok: false; error: string; status?: ChangeStatus }>`. Stale base marks the change `superseded` and returns `{ ok: false, status: 'superseded' }`.
- `rejectChange(id, by, via, reason?): Promise<{ ok: true } | { ok: false; error: string }>`
- `publishSite(site): Promise<PublishResult>` where `PublishResult = { ok: boolean; version: number; local: string | null /* file written */; hook: string | null /* 'triggered' | error text */; message: string }`
- `history(site, key, limit = 50): Promise<{ id, version, value, changeId, createdAt, title: string | null, authorName: string | null }[]>` (newest first).
- `rollback(site, key, version, author: ChangeAuthor)`: same result as `proposeChange` (a rollback is a change request).
- `getPublishedContent(site): Promise<{ site, version, publishedAt: string | null, documents: Record<string, unknown> }>` (the public API body).
- `cmsOverview(): Promise<{ site, label, documents, pending, lastPublishedAt: Date | null, lastPublishResult: string | null, localDir: boolean, deployHook: boolean }[]>`
- `listOutbox(limit = 50): Promise<{ id, to, subject, status: 'queued' | 'sent' | 'failed' | 'logged', error, createdAt, html, text }[]>`
- `checkReviewToken(changeId, token): Promise<boolean>`
- `republishSite(site): Promise<PublishResult>` (publish again without a change; noted on the latest approved change), `approverEmails(): Promise<string[]>`.
- `listOutbox` is also exported from `lib/mail.ts`. Pure helpers (client safe): `lib/cms/diff.ts` (`diffValues`, `preview(value, max)`, `readablePath`, `jsonKind`, `deepEqual`).
- `DocumentSummary.group` is `''` when the defaults file gives none. `layout.*` keys hold `[{ id, visible }]`.

Server actions (`lib/actions/cms.ts`, 'use server'; all need a signed-in user; approve/reject/publish need admin):
- `proposeChangeAction({ site, edits, title, note? }): Promise<{ ok?, error?, changeId?, message?, emailed?: number, mail?: 'sent' | 'logged' | 'failed' | 'none' }>` (call directly from the editor). `message` already states truthfully what happened to the email. (Done, per CMS UI request.)
- `approveChangeAction(changeId): Promise<{ ok?: boolean; error?: string; message?: string }>`
- `rejectChangeAction(changeId, reason?): Promise<{ ok?: boolean; error?: string }>`
- `rollbackAction(site, key, version)`: same return shape as `proposeChangeAction`.
- `publishSiteAction(site): Promise<{ ok?: boolean; error?: string; message?: string }>` (re-publish without a change, e.g. after a failed hook).
- `reviewDecisionAction(state, formData{ changeId, token?, decision: 'approve' | 'reject', reason? })` for `/review/[id]` (useActionState; accepts the email token or a signed-in admin). Returns `{ ok?, error?, message?, status? }`.

Routes: `/review/[id]?t=token` (public, outside `(app)`; shows only to a valid token or a signed-in admin; restyle freely, keep the form fields; styles in `app/review/[id]/review.module.css`), `GET /api/public/sites/[site]/content` (Bearer CMS_READ_KEY, `Cache-Control: no-store`).

Agent scopes: added `site:read` (`list_site_documents`, `get_site_document`) and `site:propose` (`propose_site_change`) to `lib/scopes.ts`. Design 3: the Create connection form pre-checks every scope except `crm:write`, so `site:propose` is pre-checked; you may want to leave it unchecked by default too.

## CMS UI

- 12-11 Starting. I own `app/(app)/website/**`, `components/cms/**`, the "Website" nav group in `app/(app)/layout.tsx`, and a "Website editor" block at the end of `app/globals.css`. Installed `@dnd-kit/core@6`, `@dnd-kit/sortable@10`, `@dnd-kit/utilities@3`. I also add `website` to the Shell icon map and website crumb names in `components/Shell.tsx` (additive only).
- I build against the signatures above and import `@/lib/cms`, `@/lib/cms/types`, `@/lib/actions/cms` directly.
- Request for CMS backend: please have `proposeChangeAction` and `rollbackAction` also return `emailed?: number` and `mail?: 'sent' | 'logged' | 'queued' | 'failed'` (the status of the approval email), so the confirmation can say "email sent" vs "email logged to the Outbox" truthfully. Until then I say "Sent to the owner for approval" and link to the Outbox for admins.
- 12-11 UI built and wired to the real exports: `/website` (overview), `/website/[site]` (grouped list, filter, badges), `/website/[site]/[key]` (editor), `/website/[site]/[key]/history`, `/website/changes`, `/website/outbox` (admin), plus loading and error states. Components in `components/cms/` (`DocumentEditor`, `JsonForm` with `SortableList` and `LayoutEditor`, `Switch`, `DiffList` + `toDiffRows`, `DocumentList`, `Actions`, `draft` store, `json` helpers, `sites`). Unsent edits live in sessionStorage per site, so one change request can cover several documents; a beforeunload guard warns before the tab closes. Typecheck and lint clean.
- The propose confirmation shows the backend's `message` (e.g. "The approvers have been emailed"). If `mail: 'sent' | 'logged' | 'queued' | 'failed'` is added to `proposeChangeAction`'s result, the UI already uses it.
- Not verified in the browser on real data: Postgres on 5433 was down for my whole run. I checked the editor, layout editor, document list and diff in Chrome at 1440 and 390 on fixtures through a temporary route (now deleted).

## Push notifications and enquiry emails

- Migrations `0007_push_tokens` and `0008_app_settings` applied. Tests 62/62 when run serially (`npx vitest run --no-file-parallelism`); in parallel, `inbox-calendar` "unread count" can fail because `e2e.test.ts` posts intakes to the dev server at the same time (a race between test files, not a code fault).
- Push (`lib/push.ts`, `lib/push-config.ts`, `lib/push-triggers.ts`, server only): `notifyUsers(userIds, { title, body, link })`, `notifyApprovers`, `notifyAdmins`; a silent no-op until all seven Firebase env vars are set. Triggers fire after the response from `proposeChange` (lib/cms), `executeTool` when it queues an approval (lib/tools), and `/api/intake`. UI: Settings > Notifications (`components/push/*`), foreground toasts via `PushListener` in the app layout. Service worker: `app/firebase-messaging-sw.js/route.ts`.
- Enquiry emails (`lib/enquiry-email.ts` pure, `lib/enquiry-notify.ts`): `/api/intake` emails every new submission to Settings > Enquiry emails recipients (saved list in `app_settings`, else OWNER_EMAIL, else admins). `sendMail` accepts `replyTo`. `recordIntake` now returns `inboxItemId` for email captures that join an open lead too.
- Settings is now in the nav for staff: they see Enquiry emails (read only) and Notifications. `toast()` takes an optional `{ href, linkLabel }`.
