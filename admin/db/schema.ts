
import { boolean, customType, date, index, integer, jsonb, numeric, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

export const roleEnum = pgEnum('role', ['admin', 'staff'])
export const stageEnum = pgEnum('lead_stage', ['new', 'contacted', 'proposal', 'won', 'lost'])
export const sourceEnum = pgEnum('lead_source', ['company-enquiry', 'portfolio-invite', 'lead-email', 'manual', 'course-payment', 'callback-request'])
export const activityKindEnum = pgEnum('activity_kind', ['intake', 'note', 'stage', 'task'])

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: roleEnum('role').notNull().default('staff'),
  createdAt: createdAt(),
})

// The cookie holds a random token; only its SHA-256 is stored, so a database read cannot be replayed as a session.
export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
})

export const organisations = pgTable('organisations', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  // Lower-cased, whitespace-collapsed name: the dedupe key for intake.
  nameKey: text('name_key').notNull().unique(),
  website: text('website'),
  createdAt: createdAt(),
})

export const contacts = pgTable(
  'contacts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull().default(''),
    // Stored lower-cased: the dedupe key for intake.
    email: text('email').notNull().unique(),
    phone: text('phone'),
    jobTitle: text('job_title'),
    organisationId: uuid('organisation_id').references(() => organisations.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('contacts_org_idx').on(t.organisationId)],
)

export const leads = pgTable(
  'leads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    contactId: uuid('contact_id').notNull().references(() => contacts.id, { onDelete: 'cascade' }),
    organisationId: uuid('organisation_id').references(() => organisations.id, { onDelete: 'set null' }),
    stage: stageEnum('stage').notNull().default('new'),
    source: sourceEnum('source').notNull(),
    // What the enquiry is about, e.g. "AI capability building" or "Keynote".
    interest: text('interest'),
    // Extra structured fields from the form (request, team size, timeline, format, date and city, source label, raw payload).
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('leads_stage_idx').on(t.stage), index('leads_source_idx').on(t.source), index('leads_contact_idx').on(t.contactId)],
)

export const agents = pgTable('agents', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  // SHA-256 of the bearer token. The token itself is shown once and never stored.
  tokenHash: text('token_hash').notNull().unique(),
  // First characters of the token, safe to display so people can tell tokens apart.
  tokenPrefix: text('token_prefix').notNull(),
  scopes: text('scopes').array().notNull(),
  // When true, this connection's crm:write tool calls wait in the Approvals queue instead of applying at once.
  requireApproval: boolean('require_approval').notNull().default(false),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
})

// The activity timeline: intake submissions, notes, stage changes and task events, by a person or an agent.
export const activities = pgTable(
  'activities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'cascade' }),
    kind: activityKindEnum('kind').notNull(),
    body: text('body').notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    agentId: uuid('agent_id').references(() => agents.id, { onDelete: 'set null' }),
    // Who proposed the change when it came from an agent, e.g. "Follow-up (built-in)", approved by userId.
    actorLabel: text('actor_label'),
    createdAt: createdAt(),
  },
  (t) => [index('activities_lead_idx').on(t.leadId, t.createdAt), index('activities_contact_idx').on(t.contactId)],
)

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'cascade' }),
    dueDate: date('due_date'),
    done: boolean('done').notNull().default(false),
    assigneeId: uuid('assignee_id').references(() => users.id, { onDelete: 'set null' }),
    createdByUser: uuid('created_by_user').references(() => users.id, { onDelete: 'set null' }),
    createdByAgent: uuid('created_by_agent').references(() => agents.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [index('tasks_open_idx').on(t.done, t.dueDate), index('tasks_lead_idx').on(t.leadId)],
)

export const agentAudit = pgTable(
  'agent_audit',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    agentId: uuid('agent_id').references(() => agents.id, { onDelete: 'set null' }),
    agentName: text('agent_name').notNull(),
    tool: text('tool').notNull(),
    // A short, truncated summary of the arguments. Never contains the token.
    argsSummary: text('args_summary').notNull(),
    ok: boolean('ok').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('agent_audit_created_idx').on(t.createdAt)],
)

// pgvector column without a fixed dimension, so the embeddings provider can change (384 local, 1536 OpenAI,
// 1024 Voyage). Search filters on `model`, so vectors of different sizes are never compared.
const vector = customType<{ data: number[]; driverData: string }>({
  dataType: () => 'vector',
  toDriver: (value) => `[${value.join(',')}]`,
  fromDriver: (value) => JSON.parse(value) as number[],
})

export const kbDocuments = pgTable('kb_documents', {
  id: uuid('id').primaryKey().defaultRandom(),
  // Repo-relative path, plus "#p12" for a PDF page.
  sourcePath: text('source_path').notNull().unique(),
  title: text('title').notNull(),
  kind: text('kind').notNull(),
  contentHash: text('content_hash').notNull(),
  model: text('model').notNull(),
  chunkCount: integer('chunk_count').notNull().default(0),
  indexedAt: timestamp('indexed_at', { withTimezone: true }).notNull().defaultNow(),
})

export const kbChunks = pgTable(
  'kb_chunks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    documentId: uuid('document_id').notNull().references(() => kbDocuments.id, { onDelete: 'cascade' }),
    sourcePath: text('source_path').notNull(),
    title: text('title').notNull(),
    chunkIndex: integer('chunk_index').notNull(),
    content: text('content').notNull(),
    model: text('model').notNull(),
    embedding: vector('embedding').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('kb_chunks_model_idx').on(t.model), uniqueIndex('kb_chunks_doc_idx').on(t.documentId, t.chunkIndex)],
)

export const kbRuns = pgTable('kb_runs', {
  id: uuid('id').primaryKey().defaultRandom(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  model: text('model').notNull(),
  status: text('status').notNull().default('running'),
  documents: integer('documents').notNull().default(0),
  chunks: integer('chunks').notNull().default(0),
  message: text('message'),
  trigger: text('trigger').notNull().default('cli'),
})

// The six built-in agents. Defaults are seeded from lib/builtin/defaults.ts; the prompt and switches are editable.
export const builtinAgents = pgTable('builtin_agents', {
  key: text('key').primaryKey(),
  enabled: boolean('enabled').notNull().default(true),
  needsApproval: boolean('needs_approval').notNull().default(true),
  systemPrompt: text('system_prompt').notNull(),
  settings: jsonb('settings').$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const agentRuns = pgTable(
  'agent_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    agentKey: text('agent_key').notNull(),
    trigger: text('trigger').notNull(),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    input: text('input').notNull().default(''),
    output: text('output').notNull().default(''),
    sources: jsonb('sources').$type<{ title: string; sourcePath: string }[]>().notNull().default([]),
    toolCalls: jsonb('tool_calls').$type<{ tool: string; args: string; result: string; ok: boolean }[]>().notNull().default([]),
    status: text('status').notNull().default('running'),
    error: text('error'),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [index('agent_runs_key_idx').on(t.agentKey, t.startedAt)],
)

// Proposed writes from agents that need a person's approval before they touch CRM data.
export const approvals = pgTable(
  'approvals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    agentId: uuid('agent_id').references(() => agents.id, { onDelete: 'set null' }),
    builtinKey: text('builtin_key'),
    agentName: text('agent_name').notNull(),
    runId: uuid('run_id').references(() => agentRuns.id, { onDelete: 'set null' }),
    tool: text('tool').notNull(),
    args: jsonb('args').$type<Record<string, unknown>>().notNull(),
    summary: text('summary').notNull(),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'cascade' }),
    factCheck: jsonb('fact_check').$type<Record<string, unknown> | null>(),
    status: text('status').notNull().default('pending'),
    decidedBy: uuid('decided_by').references(() => users.id, { onDelete: 'set null' }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    result: text('result'),
    createdAt: createdAt(),
  },
  (t) => [index('approvals_status_idx').on(t.status, t.createdAt)],
)

// Booked or tentative sessions (keynotes, workshops, training days) for the calendar.
export const engagements = pgTable(
  'engagements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    kind: text('kind').notNull().default('session'),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on'),
    city: text('city'),
    venue: text('venue'),
    status: text('status').notNull().default('tentative'),
    notes: text('notes'),
    createdAt: createdAt(),
  },
  (t) => [index('engagements_start_idx').on(t.startsOn)],
)

// One row per website submission: the team's inbox. Always linked to the lead it created or joined.
export const inboxItems = pgTable(
  'inbox_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    source: sourceEnum('source').notNull(),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    activityId: uuid('activity_id').references(() => activities.id, { onDelete: 'set null' }),
    readAt: timestamp('read_at', { withTimezone: true }),
    readBy: uuid('read_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('inbox_unread_idx').on(t.readAt, t.createdAt), index('inbox_lead_idx').on(t.leadId)],
)

// One-time setup links for new staff. Only the SHA-256 of the token is stored; valid for 72 hours, single use.
export const userInvites = pgTable(
  'user_invites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    role: roleEnum('role').notNull().default('staff'),
    tokenHash: text('token_hash').notNull().unique(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('user_invites_email_idx').on(t.email)],
)

// Website content (CMS). Each row is one editable content module of a site ("brand" = tarunspeaks.in,
// "portfolio" = tarunmakhija.in), holding the published value. Edits never write here directly: they become
// site_changes and land only when an approver approves them.
export const siteDocuments = pgTable(
  'site_documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    site: text('site').notNull(),
    key: text('key').notNull(),
    label: text('label').notNull(),
    group: text('group').notNull().default(''),
    description: text('description').notNull().default(''),
    value: jsonb('value').$type<unknown>().notNull(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [uniqueIndex('site_documents_site_key_idx').on(t.site, t.key)],
)

// A change request over one or more documents of a site. The review token (emailed to approvers) is single use;
// only its SHA-256 is stored.
export const siteChanges = pgTable(
  'site_changes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    site: text('site').notNull(),
    // pending | approved | rejected | superseded | failed
    status: text('status').notNull().default('pending'),
    title: text('title').notNull(),
    note: text('note').notNull().default(''),
    authorUserId: uuid('author_user_id').references(() => users.id, { onDelete: 'set null' }),
    authorAgent: text('author_agent'),
    baseVersions: jsonb('base_versions').$type<Record<string, number>>().notNull(),
    patch: jsonb('patch').$type<Record<string, unknown>>().notNull(),
    diff: jsonb('diff').$type<{ key: string; path: string; kind: string; before: unknown; after: unknown; text: string }[]>().notNull(),
    tokenHash: text('token_hash'),
    tokenExpiresAt: timestamp('token_expires_at', { withTimezone: true }),
    decidedBy: uuid('decided_by').references(() => users.id, { onDelete: 'set null' }),
    // Who decided when it was not a signed-in user (an approver who used the email link).
    decidedByLabel: text('decided_by_label'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    // panel | email
    decidedVia: text('decided_via'),
    // Reason given when rejecting, or why the change was superseded.
    decisionNote: text('decision_note'),
    publishResult: text('publish_result'),
    createdAt: createdAt(),
  },
  (t) => [index('site_changes_status_idx').on(t.site, t.status, t.createdAt)],
)

// Every published value of every document, for history and rollback.
export const siteVersions = pgTable(
  'site_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    site: text('site').notNull(),
    key: text('key').notNull(),
    version: integer('version').notNull(),
    value: jsonb('value').$type<unknown>().notNull(),
    changeId: uuid('change_id').references(() => siteChanges.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('site_versions_doc_idx').on(t.site, t.key, t.version)],
)

// Every email the panel sends. Without RESEND_API_KEY mail is not sent and is stored as "logged".
export const outboxEmails = pgTable(
  'outbox_emails',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    to: text('to').notNull(),
    subject: text('subject').notNull(),
    html: text('html').notNull(),
    text: text('text').notNull(),
    // queued | sent | failed | logged
    status: text('status').notNull().default('queued'),
    providerId: text('provider_id'),
    error: text('error'),
    createdAt: createdAt(),
  },
  (t) => [index('outbox_created_idx').on(t.createdAt)],
)

// Web push (Firebase Cloud Messaging): one row per browser a person turned notifications on in.
// The token is what FCM addresses; rows are removed when FCM reports the token dead.
export const pushTokens = pgTable(
  'push_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    // Browser and OS from the user agent, e.g. "Chrome on Windows".
    label: text('label').notNull().default(''),
    createdAt: createdAt(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('push_tokens_user_idx').on(t.userId)],
)

// Small panel settings edited from Settings, e.g. "enquiry_recipients" (who is emailed about new website enquiries).
export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<unknown>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
})

export type Stage = (typeof stageEnum.enumValues)[number]
export type Source = (typeof sourceEnum.enumValues)[number]

// The workspace's Google Calendar connection (one per panel). The refresh token is encrypted with
// AES-256-GCM (see lib/google-calendar.ts) and never leaves the server.
export const googleCalendarConnections = pgTable('google_calendar_connections', {
  id: text('id').primaryKey().default('workspace'),
  googleEmail: text('google_email').notNull(),
  calendarId: text('calendar_id').notNull().default('primary'),
  refreshTokenEnc: text('refresh_token_enc').notNull(),
  connectedBy: uuid('connected_by').references(() => users.id, { onDelete: 'set null' }),
  connectedAt: timestamp('connected_at', { withTimezone: true }).notNull().defaultNow(),
  lastError: text('last_error'),
})

// Timed meetings scheduled from the panel. When Google Calendar is connected each one is mirrored as a
// Google event (with invitations and an optional Meet link) and kept in step both ways.
export const meetings = pgTable(
  'meetings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    description: text('description'),
    location: text('location'),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    attendees: jsonb('attendees').$type<string[]>().notNull().default([]),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('scheduled'),
    withMeet: boolean('with_meet').notNull().default(false),
    meetLink: text('meet_link'),
    googleEventId: text('google_event_id'),
    googleHtmlLink: text('google_html_link'),
    syncError: text('sync_error'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('meetings_start_idx').on(t.startsAt), index('meetings_lead_idx').on(t.leadId), uniqueIndex('meetings_google_event_idx').on(t.googleEventId)],
)

// Course payments confirmed by Razorpay on the brand site (checkout confirmation and/or the payment.captured
// webhook, so the same payment can arrive twice). payment_id is unique: a repeat delivery records nothing.
export const coursePayments = pgTable(
  'course_payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    paymentId: text('payment_id').notNull(),
    orderId: text('order_id'),
    amount: numeric('amount', { precision: 12, scale: 2, mode: 'number' }).notNull(),
    course: text('course').notNull(),
    batch: text('batch'),
    scholarshipOff: numeric('scholarship_off', { precision: 12, scale: 2, mode: 'number' }),
    via: text('via'),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    inboxItemId: uuid('inbox_item_id').references(() => inboxItems.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('course_payments_payment_idx').on(t.paymentId), index('course_payments_contact_idx').on(t.contactId)],
)

// Scholarship and discount codes for the course, given to chosen people (or open to anyone with the code).
// Codes are stored upper case, so the unique index makes them unique regardless of case.
export const coupons = pgTable(
  'coupons',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: text('code').notNull(),
    // fixed: value is rupees off; percent: value is a percentage of the course fee.
    kind: text('kind').notNull().default('fixed'),
    value: numeric('value', { precision: 12, scale: 2, mode: 'number' }).notNull(),
    course: text('course').notNull().default('Roadmap to Digital Marketing 2.0'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    maxUses: integer('max_uses').notNull().default(1),
    uses: integer('uses').notNull().default(0),
    // true: only the listed recipients can use it; false: anyone with the code.
    restricted: boolean('restricted').notNull().default(true),
    disabled: boolean('disabled').notNull().default(false),
    note: text('note'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('coupons_code_idx').on(t.code)],
)

// One row per person a coupon was given to: when it was emailed and when they used it.
export const couponRecipients = pgTable(
  'coupon_recipients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    couponId: uuid('coupon_id').notNull().references(() => coupons.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    name: text('name'),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    sendCount: integer('send_count').notNull().default(0),
    redeemedAt: timestamp('redeemed_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('coupon_recipients_unique_idx').on(t.couponId, t.email), index('coupon_recipients_email_idx').on(t.email)],
)

// Each verified payment that used a coupon, once per Razorpay payment.
export const couponRedemptions = pgTable(
  'coupon_redemptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    couponId: uuid('coupon_id').notNull().references(() => coupons.id, { onDelete: 'cascade' }),
    paymentId: text('payment_id').notNull(),
    email: text('email').notNull(),
    amount: numeric('amount', { precision: 12, scale: 2, mode: 'number' }),
    offRupees: numeric('off_rupees', { precision: 12, scale: 2, mode: 'number' }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('coupon_redemptions_payment_idx').on(t.paymentId), index('coupon_redemptions_coupon_idx').on(t.couponId)],
)
