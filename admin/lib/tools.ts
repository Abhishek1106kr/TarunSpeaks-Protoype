// The one tool layer agents use. The MCP server (external agents such as Claude Code and Codex) and the built-in
// agents both call executeTool, so scopes, approval gating and the audit log behave the same for every agent.
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import { addNote, createTask, getLead, listLeads, listTasks, updateLeadStage, type Actor } from './crm'
import { createEngagement, listEngagements, listStaleLeads, setLeadTriage, weeklyStats } from './crm-agents'
import { getDocument, listDocuments, proposeChange } from './cms'
import { COURSE_IDS, getCourse, listCourses, proposeCourseEdit } from './courses'
import { sites } from './cms/types'
import { searchKnowledge } from './knowledge'
import { onApprovalQueued } from './push-triggers'
import { sourceValues, stageLabel, stageValues } from './labels'
import { type Scope, hasScope, summariseArgs } from './scopes'

export type ToolActor =
  | { kind: 'external'; id: string; name: string; scopes: string[]; needsApproval: boolean }
  | { kind: 'builtin'; key: string; name: string; scopes: string[]; needsApproval: boolean; runId?: string }

type Shape = z.ZodRawShape
type Def<S extends Shape> = {
  scope: Scope
  title: string
  description: string
  input: S
  write?: boolean
  // One line for the Approvals queue describing the proposed change.
  summarise?: (args: z.infer<z.ZodObject<S>>) => string
  run: (args: z.infer<z.ZodObject<S>>, actor: Actor) => Promise<unknown>
}
const def = <S extends Shape>(d: Def<S>) => d

const notFound = (value: unknown, what = 'Lead') => {
  if (!value) throw new Error(`${what} not found`)
  return value
}

export const tools = {
  search_knowledge: def({
    scope: 'knowledge:read',
    title: 'Search knowledge base',
    description: 'Semantic search over TarunSpeaks programmes, consulting, speaking, case studies, articles, FAQ, clients, testimonials, the portfolio, docs and the company profile PDF. Returns passages with their source path.',
    input: { query: z.string().min(2).max(500), limit: z.number().int().min(1).max(15).optional() },
    run: async (a) => (await searchKnowledge(a.query, a.limit ?? 6)).map((hit) => ({ title: hit.title, source: hit.sourcePath, similarity: Number(hit.similarity.toFixed(3)), content: hit.content })),
  }),
  list_leads: def({
    scope: 'crm:read',
    title: 'List leads',
    description: 'List CRM leads, newest first. Filter by stage, source or a text search over title, contact and organisation.',
    input: { stage: z.enum(stageValues).optional(), source: z.enum(sourceValues).optional(), query: z.string().max(200).optional(), limit: z.number().int().min(1).max(100).optional() },
    run: async (a) => {
      const { rows, total } = await listLeads({ stage: a.stage, source: a.source, q: a.query, limit: a.limit ?? 20 })
      return { total, leads: rows.map((r) => ({ id: r.id, title: r.title, stage: stageLabel(r.stage), source: r.source, interest: r.interest, contact: r.contactName || r.contactEmail, email: r.contactEmail, organisation: r.organisationName, createdAt: r.createdAt })) }
    },
  }),
  get_lead: def({
    scope: 'crm:read',
    title: 'Get lead',
    description: 'One lead with its contact, organisation, details, activity timeline and tasks.',
    input: { leadId: z.uuid() },
    run: async (a) => {
      const lead = notFound(await getLead(a.leadId)) as NonNullable<Awaited<ReturnType<typeof getLead>>>
      // The raw form payload repeats the same fields; leave it out of the agent's view.
      const details = Object.fromEntries(Object.entries(lead.details as Record<string, unknown>).filter(([key]) => key !== 'raw'))
      return { ...lead, stage: stageLabel(lead.stage), details, timeline: lead.timeline.map((t) => ({ kind: t.kind, body: t.body, by: t.userName ?? t.agentName ?? t.actorLabel ?? 'website form', at: t.createdAt })) }
    },
  }),
  list_tasks: def({
    scope: 'crm:read',
    title: 'List tasks',
    description: 'List tasks. Status defaults to open. Optionally only overdue, due today or upcoming, or the tasks of one lead.',
    input: { status: z.enum(['open', 'done', 'all']).optional(), due: z.enum(['overdue', 'today', 'upcoming']).optional(), leadId: z.uuid().optional() },
    run: (a) => listTasks({ status: a.status, due: a.due, leadId: a.leadId, limit: 100 }),
  }),
  add_note: def({
    scope: 'crm:write',
    write: true,
    title: 'Add note',
    description: 'Add a note to a lead timeline, attributed to this agent.',
    input: { leadId: z.uuid(), body: z.string().min(1).max(5000) },
    summarise: (a) => `Add a note: ${a.body.slice(0, 160)}${a.body.length > 160 ? '...' : ''}`,
    run: async (a, actor) => ({ noteId: notFound(await addNote(a.leadId, a.body, actor)) }),
  }),
  update_lead_stage: def({
    scope: 'crm:write',
    write: true,
    title: 'Update lead stage',
    description: 'Move a lead to another pipeline stage. Recorded on the timeline.',
    input: { leadId: z.uuid(), stage: z.enum(stageValues) },
    summarise: (a) => `Move the lead to ${stageLabel(a.stage)}`,
    run: async (a, actor) => {
      const r = notFound(await updateLeadStage(a.leadId, a.stage, actor)) as { from: string; to: string; changed: boolean }
      return { from: stageLabel(r.from), to: stageLabel(r.to), changed: r.changed }
    },
  }),
  create_task: def({
    scope: 'crm:write',
    write: true,
    title: 'Create task',
    description: 'Create a follow-up task, optionally linked to a lead and with a due date (YYYY-MM-DD).',
    input: { title: z.string().min(1).max(300), leadId: z.uuid().optional(), dueDate: z.iso.date().optional() },
    summarise: (a) => `Create a task: ${a.title}${a.dueDate ? `, due ${a.dueDate}` : ''}`,
    run: async (a, actor) => {
      const t = notFound(await createTask({ title: a.title, leadId: a.leadId, dueDate: a.dueDate }, actor)) as { id: string; title: string; dueDate: string | null }
      return { taskId: t.id, title: t.title, dueDate: t.dueDate }
    },
  }),
  list_stale_leads: def({
    scope: 'crm:read',
    title: 'List stale leads',
    description: 'Open leads with no activity for the given number of days, or with an overdue task.',
    input: { days: z.number().int().min(1).max(90) },
    run: (a) => listStaleLeads(a.days),
  }),
  weekly_stats: def({
    scope: 'crm:read',
    title: 'Weekly CRM figures',
    description: 'Counts for the last seven days from CRM data: new leads by source and interest, stage moves, won and lost, overdue tasks, approvals waiting and agent activity.',
    input: {},
    run: () => weeklyStats(),
  }),
  list_engagements: def({
    scope: 'crm:read',
    title: 'List calendar sessions',
    description: 'Booked or tentative sessions (keynotes, workshops, training days) between two dates (YYYY-MM-DD). Use it to check for clashes.',
    input: { from: z.iso.date(), to: z.iso.date() },
    run: (a) => listEngagements(a.from, a.to),
  }),
  set_lead_triage: def({
    scope: 'crm:write',
    write: true,
    title: 'Set lead triage',
    description: 'Record the triage of a lead: category, buyer type, fit score from 1 to 5 with a one-line reason, suggested owner, next step and whether it looks like spam.',
    input: {
      leadId: z.uuid(),
      category: z.enum(['Corporate training', 'Consulting', 'AI capability', 'RMDM course', 'Keynote invite', 'Other', 'Spam']),
      buyerType: z.enum(['CHRO, HR or L&D', 'Founder or CEO', 'Event organiser', 'Individual', 'Unknown']),
      fitScore: z.number().int().min(1).max(5),
      fitReason: z.string().min(3).max(300),
      suggestedOwner: z.string().max(100).optional(),
      nextStep: z.string().min(3).max(300),
      spam: z.boolean(),
    },
    summarise: (a) => `Triage as ${a.category}, ${a.buyerType}, fit ${a.fitScore} of 5${a.spam ? ', likely spam' : ''}`,
    run: async (a, actor) => notFound(await setLeadTriage(a.leadId, a, actor)),
  }),
  create_engagement: def({
    scope: 'crm:write',
    write: true,
    title: 'Pencil in a session',
    description: 'Add a tentative session to the calendar (keynote, workshop or training day), optionally linked to a lead.',
    input: {
      title: z.string().min(1).max(200),
      kind: z.enum(['keynote', 'workshop', 'training', 'session']),
      startsOn: z.iso.date(),
      endsOn: z.iso.date().optional(),
      city: z.string().max(100).optional(),
      leadId: z.uuid().optional(),
      notes: z.string().max(2000).optional(),
    },
    summarise: (a) => `Pencil in ${a.kind}: ${a.title}, ${a.startsOn}${a.city ? `, ${a.city}` : ''} (tentative)`,
    run: async (a, actor) => {
      const row = notFound(await createEngagement({ ...a, status: 'tentative' }, actor), 'Lead') as { id: string }
      return { engagementId: row.id, status: 'tentative' }
    },
  }),
  list_site_documents: def({
    scope: 'site:read',
    title: 'List website content',
    description: 'List the editable content documents of a website: "brand" is tarunspeaks.in, "portfolio" is tarunmakhija.in. Returns key, label, group, version and pending change count.',
    input: { site: z.enum(sites) },
    run: async (a) => (await listDocuments(a.site)).map((d) => ({ key: d.key, label: d.label, group: d.group, description: d.description, version: d.version, pendingChanges: d.pendingChanges })),
  }),
  get_site_document: def({
    scope: 'site:read',
    title: 'Get website content',
    description: 'One published content document of a website with its full JSON value. Read it before proposing a change, and keep the same JSON shape.',
    input: { site: z.enum(sites), key: z.string().min(1).max(200) },
    run: async (a) => notFound(await getDocument(a.site, a.key), 'Document'),
  }),
  propose_site_change: def({
    scope: 'site:propose',
    title: 'Propose a website change',
    description:
      'Propose new values for one or more content documents of one website. edits maps document key to the complete new JSON value (same kind as today). Nothing goes live until an approver approves it from the emailed link or the admin panel. Never invent facts, figures, clients or testimonials.',
    input: {
      site: z.enum(sites),
      edits: z.record(z.string().min(1).max(200), z.unknown()),
      title: z.string().min(3).max(200),
      note: z.string().max(4000).optional(),
    },
    run: async (a, actor) => {
      const result = await proposeChange({ site: a.site, edits: a.edits, title: a.title, note: a.note, author: { agent: await actorName(actor) } })
      if (!result.ok) throw new Error(result.error)
      return { status: 'pending_approval', changeId: result.changeId, differences: result.diff.map((d) => d.text), message: 'Sent for approval. Nothing changes on the site until an approver approves it.' }
    },
  }),
  list_courses: def({
    scope: 'site:read',
    title: 'List courses',
    description: 'The courses sold on tarunspeaks.in (ids pbc, pbc-mentorship, rmdm) with price, struck-through price, start date, seats, public and personal code counts and pending approvals.',
    input: {},
    run: async () => (await listCourses()).map((c) => ({ id: c.id, name: c.name, url: c.url, price: c.price, was: c.was, badge: c.badge, startDate: c.startDate, seats: c.seats, seatsTaken: c.seatsTaken, checkoutUrl: c.checkoutUrl, publicCodes: c.publicCodes, personalCodes: c.personalCodes, pending: c.pending })),
  }),
  get_course: def({
    scope: 'site:read',
    title: 'Get a course',
    description: 'One course with its editable fields (name, label, current value, type, hint) and the content documents that hold the rest of its page. Use the field names with propose_course_change.',
    input: { id: z.enum(COURSE_IDS) },
    run: async (a) => notFound(await getCourse(a.id), 'Course'),
  }),
  propose_course_change: def({
    scope: 'site:propose',
    title: 'Propose a course change',
    description:
      'Propose new values for course fields (price, was, startDate, seats and others from get_course). Only the fields given change. Prices are rupee amounts like ₹14,999; dates are YYYY-MM-DD. Nothing goes live until an approver approves it. Never invent prices, dates or seat counts.',
    input: { id: z.enum(COURSE_IDS), fields: z.record(z.string().min(1).max(60), z.string().max(2000)), note: z.string().max(4000).optional() },
    run: async (a, actor) => {
      const result = await proposeCourseEdit(a.id, a.fields, { agent: await actorName(actor) }, a.note)
      if (!result.ok) throw new Error(result.error)
      return { status: 'pending_approval', changeId: result.changeId, differences: result.diff.map((d) => d.text), message: 'Sent for approval. Nothing changes on the site until an approver approves it.' }
    },
  }),
}

// The agent label stored as a site change's author.
async function actorName(actor: Actor) {
  if ('agentId' in actor && actor.agentId) {
    const [row] = await getDb().select({ name: schema.agents.name }).from(schema.agents).where(eq(schema.agents.id, actor.agentId))
    if (row) return row.name
  }
  if ('actorLabel' in actor && actor.actorLabel) return actor.actorLabel
  return 'Agent'
}

export type ToolName = keyof typeof tools
export const toolNames = Object.keys(tools) as ToolName[]
// The tools external agents see over MCP.
export const MCP_TOOLS: ToolName[] = ['search_knowledge', 'list_leads', 'get_lead', 'add_note', 'update_lead_stage', 'create_task', 'list_tasks', 'list_site_documents', 'get_site_document', 'propose_site_change', 'list_courses', 'get_course', 'propose_course_change']

export type ToolOutcome = { ok: true; data: unknown } | { ok: true; pending: true; approvalId: string; message: string } | { ok: false; error: string }

const auditName = (actor: ToolActor) => (actor.kind === 'builtin' ? `${actor.name} (built-in)` : actor.name)

async function audit(actor: ToolActor, tool: string, summary: string, ok: boolean) {
  await getDb()
    .insert(schema.agentAudit)
    .values({ agentId: actor.kind === 'external' ? actor.id : null, agentName: auditName(actor), tool, argsSummary: summary, ok })
}

const writeActor = (actor: ToolActor): Actor => (actor.kind === 'external' ? { agentId: actor.id } : { actorLabel: auditName(actor) })

export async function executeTool(actor: ToolActor, name: string, rawArgs: unknown): Promise<ToolOutcome> {
  const tool = tools[name as ToolName] as Def<Shape> | undefined
  const summary = summariseArgs(rawArgs)
  if (!tool) return { ok: false, error: `Unknown tool ${name}` }
  if (!hasScope(actor.scopes, tool.scope)) {
    await audit(actor, name, summary, false)
    return { ok: false, error: `This agent lacks the scope for ${name} (needs ${tool.scope}).` }
  }
  const parsed = z.object(tool.input).safeParse(rawArgs ?? {})
  if (!parsed.success) {
    await audit(actor, name, summary, false)
    return { ok: false, error: `Invalid arguments: ${parsed.error.issues[0]?.path.join('.')} ${parsed.error.issues[0]?.message}` }
  }
  const args = parsed.data as Record<string, unknown>

  if (tool.write && actor.needsApproval) {
    const leadId = typeof args.leadId === 'string' ? args.leadId : null
    const [row] = await getDb()
      .insert(schema.approvals)
      .values({
        agentId: actor.kind === 'external' ? actor.id : null,
        builtinKey: actor.kind === 'builtin' ? actor.key : null,
        agentName: auditName(actor),
        runId: actor.kind === 'builtin' ? (actor.runId ?? null) : null,
        tool: name,
        args,
        summary: tool.summarise?.(args) ?? name,
        leadId,
      })
      .returning({ id: schema.approvals.id })
    await audit(actor, name, `queued for approval: ${summary}`, true)
    onApprovalQueued({ id: row.id, agentName: auditName(actor), summary: tool.summarise?.(args) ?? name })
    return { ok: true, pending: true, approvalId: row.id, message: 'Pending approval: a person on the team must approve this change in the Approvals queue before it is applied.' }
  }

  try {
    const data = await tool.run(args, writeActor(actor))
    await audit(actor, name, summary, true)
    return { ok: true, data }
  } catch (error) {
    await audit(actor, name, summary, false)
    return { ok: false, error: error instanceof Error ? error.message : 'Tool failed' }
  }
}

// A person approves or rejects a queued change. Approving runs the tool now, attributed to the approver and the agent.
export async function decideApproval(approvalId: string, decision: 'approve' | 'reject', user: { id: string; name: string }) {
  const db = getDb()
  const [row] = await db.select().from(schema.approvals).where(and(eq(schema.approvals.id, approvalId), eq(schema.approvals.status, 'pending')))
  if (!row) return { ok: false as const, error: 'That request was already decided or no longer exists.' }
  let result = 'Rejected'
  let ok = true
  if (decision === 'approve') {
    const tool = tools[row.tool as ToolName] as Def<Shape> | undefined
    try {
      if (!tool) throw new Error(`Unknown tool ${row.tool}`)
      result = JSON.stringify(await tool.run(row.args, { userId: user.id, actorLabel: row.agentName })).slice(0, 1000)
    } catch (error) {
      ok = false
      result = error instanceof Error ? error.message : 'Failed'
    }
  }
  const status = decision === 'reject' ? 'rejected' : ok ? 'approved' : 'failed'
  await db.update(schema.approvals).set({ status, decidedBy: user.id, decidedAt: new Date(), result }).where(eq(schema.approvals.id, approvalId))
  await db.insert(schema.agentAudit).values({ agentId: row.agentId, agentName: row.agentName, tool: row.tool, argsSummary: `${status} by ${user.name}`, ok })
  return ok ? { ok: true as const, status } : { ok: false as const, error: result }
}

// JSON Schema for the Claude API tool definitions.
export function toolSchemas(names: ToolName[]) {
  return names.map((name) => {
    const tool = tools[name] as Def<Shape>
    const schemaJson = z.toJSONSchema(z.object(tool.input)) as Record<string, unknown>
    delete schemaJson.$schema
    return { name, description: tool.description, input_schema: schemaJson as { type: 'object'; [key: string]: unknown } }
  })
}

export const toolScopeOf = (name: ToolName) => tools[name].scope
export const isWriteTool = (name: ToolName) => Boolean((tools[name] as Def<Shape>).write)
