// Read-only queries for the shell and the Home page. No writes here.
import 'server-only'
import { and, asc, count, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { builtinDefs, type BuiltinKey } from '@/lib/builtin/defaults'
import { todayIso } from '@/lib/format'
import { openStages } from '@/lib/labels'
import type { Stage } from '@/db/schema'

const { leads, contacts, organisations, tasks, users, agents, activities, agentRuns, approvals, inboxItems, builtinAgents } = schema

// Sidebar counts. Inbox and approvals are "hot" (blue) when above zero; the rest are muted totals.
export async function shellCounts() {
  const db = getDb()
  const [[openLeads], [people], [orgs], [openTasks], [unread], [pending]] = await Promise.all([
    db.select({ n: count() }).from(leads).where(inArray(leads.stage, openStages)),
    db.select({ n: count() }).from(contacts),
    db.select({ n: count() }).from(organisations),
    db.select({ n: count() }).from(tasks).where(eq(tasks.done, false)),
    db.select({ n: count() }).from(inboxItems).where(isNull(inboxItems.readAt)),
    db.select({ n: count() }).from(approvals).where(eq(approvals.status, 'pending')),
  ])
  return { leads: openLeads?.n ?? 0, contacts: people?.n ?? 0, organisations: orgs?.n ?? 0, tasks: openTasks?.n ?? 0, inbox: unread?.n ?? 0, approvals: pending?.n ?? 0 }
}

// The three built-in agents with the most runs; ties keep the default order (triage, matcher, follow-up...).
export async function topBuiltinAgents(n = 3) {
  const rows = await getDb().select({ key: agentRuns.agentKey, n: count() }).from(agentRuns).groupBy(agentRuns.agentKey)
  const runs = new Map(rows.map((r) => [r.key, r.n]))
  const preferred: BuiltinKey[] = ['triage', 'matcher', 'keynote', 'followup', 'factcheck', 'digest']
  return [...builtinDefs]
    .sort((a, b) => (runs.get(b.key) ?? 0) - (runs.get(a.key) ?? 0) || preferred.indexOf(a.key) - preferred.indexOf(b.key))
    .slice(0, n)
    .map((d) => ({ key: d.key, name: d.name }))
}

export type BoardCard = { id: string; title: string; source: string; interest: string | null; contactName: string; contactEmail: string; organisationName: string | null }

// Up to `perLane` most recent leads per stage, and the count in each stage.
export async function boardPreview(perLane = 4) {
  const db = getDb()
  const stageList: Stage[] = ['new', 'contacted', 'proposal', 'won', 'lost']
  const [lanes, counts] = await Promise.all([
    Promise.all(
      stageList.map((stage) =>
        db
          .select({ id: leads.id, title: leads.title, source: leads.source, interest: leads.interest, contactName: contacts.name, contactEmail: contacts.email, organisationName: organisations.name })
          .from(leads)
          .innerJoin(contacts, eq(contacts.id, leads.contactId))
          .leftJoin(organisations, eq(organisations.id, leads.organisationId))
          .where(eq(leads.stage, stage))
          .orderBy(desc(leads.updatedAt))
          .limit(perLane),
      ),
    ),
    db.select({ stage: leads.stage, n: count() }).from(leads).groupBy(leads.stage),
  ])
  const byStage = new Map<Stage, BoardCard[]>(stageList.map((stage, i) => [stage, lanes[i]]))
  return { cards: byStage, counts: new Map(counts.map((r) => [r.stage, r.n])) }
}

// Tasks that need someone now: overdue, due today or within the next week, or open with no date (oldest first).
export async function tasksNeedingYou(limit = 6) {
  const weekAhead = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)
  return getDb()
    .select({
      id: tasks.id,
      title: tasks.title,
      dueDate: tasks.dueDate,
      done: tasks.done,
      leadId: leads.id,
      leadTitle: leads.title,
      organisationName: organisations.name,
      contactName: contacts.name,
      assigneeName: users.name,
    })
    .from(tasks)
    .leftJoin(leads, eq(leads.id, tasks.leadId))
    .leftJoin(contacts, eq(contacts.id, leads.contactId))
    .leftJoin(organisations, eq(organisations.id, leads.organisationId))
    .leftJoin(users, eq(users.id, tasks.assigneeId))
    .where(and(eq(tasks.done, false), sql`(${tasks.dueDate} is null or ${tasks.dueDate} <= ${weekAhead})`))
    .orderBy(sql`${tasks.dueDate} asc nulls last`, asc(tasks.createdAt))
    .limit(limit)
}

export async function pendingApprovals(limit = 5) {
  return getDb()
    .select({
      id: approvals.id,
      agentName: approvals.agentName,
      builtinKey: approvals.builtinKey,
      summary: approvals.summary,
      tool: approvals.tool,
      factCheck: approvals.factCheck,
      leadId: approvals.leadId,
      leadTitle: leads.title,
      createdAt: approvals.createdAt,
    })
    .from(approvals)
    .leftJoin(leads, eq(leads.id, approvals.leadId))
    .where(eq(approvals.status, 'pending'))
    .orderBy(asc(approvals.createdAt))
    .limit(limit)
}

// New leads the triage agent has not looked at yet (no details.triage).
export async function untriagedLeads(limit = 4) {
  const db = getDb()
  const where = and(eq(leads.stage, 'new'), sql`not (${leads.details} ? 'triage')`)
  const [rows, [total]] = await Promise.all([
    db
      .select({ id: leads.id, title: leads.title, source: leads.source, interest: leads.interest, createdAt: leads.createdAt, contactName: contacts.name, contactEmail: contacts.email, organisationName: organisations.name })
      .from(leads)
      .innerJoin(contacts, eq(contacts.id, leads.contactId))
      .leftJoin(organisations, eq(organisations.id, leads.organisationId))
      .where(where)
      .orderBy(desc(leads.createdAt))
      .limit(limit),
    db.select({ n: count() }).from(leads).where(where),
  ])
  return { rows, total: total?.n ?? 0 }
}

// Built-in agents with their switch, last run, runs today and approvals waiting.
export async function agentRail() {
  const db = getDb()
  const since = new Date(Date.now() - 86_400_000)
  const [rows, lastRuns, recent, waiting] = await Promise.all([
    db.select({ key: builtinAgents.key, enabled: builtinAgents.enabled }).from(builtinAgents),
    db
      .selectDistinctOn([agentRuns.agentKey], { agentKey: agentRuns.agentKey, status: agentRuns.status, startedAt: agentRuns.startedAt, leadTitle: leads.title })
      .from(agentRuns)
      .leftJoin(leads, eq(leads.id, agentRuns.leadId))
      .orderBy(agentRuns.agentKey, desc(agentRuns.startedAt)),
    db.select({ key: agentRuns.agentKey, n: count() }).from(agentRuns).where(gte(agentRuns.startedAt, since)).groupBy(agentRuns.agentKey),
    db.select({ key: approvals.builtinKey, n: count() }).from(approvals).where(eq(approvals.status, 'pending')).groupBy(approvals.builtinKey),
  ])
  return builtinDefs.map((d) => ({
    key: d.key,
    name: d.name,
    trigger: d.trigger,
    // No row yet means the agent has never been configured; it is seeded on, as on the Agents page.
    enabled: rows.find((r) => r.key === d.key)?.enabled ?? true,
    lastRun: lastRuns.find((r) => r.agentKey === d.key) ?? null,
    runsToday: recent.find((r) => r.key === d.key)?.n ?? 0,
    waiting: waiting.find((r) => r.key === d.key)?.n ?? 0,
  }))
}

// When a scheduled agent runs next (follow-up daily 09:00 IST, digest Mondays 09:00 IST). Null for agents that run on events.
export function nextScheduledRun(key: BuiltinKey, now = new Date()): Date | null {
  if (key !== 'followup' && key !== 'digest') return null
  const istOffset = 330 * 60_000
  const ist = new Date(now.getTime() + istOffset)
  const next = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), 9, 0, 0))
  if (key === 'followup') {
    if (next <= ist) next.setUTCDate(next.getUTCDate() + 1)
  } else {
    const add = (1 - next.getUTCDay() + 7) % 7
    next.setUTCDate(next.getUTCDate() + add)
    if (next <= ist) next.setUTCDate(next.getUTCDate() + 7)
  }
  return new Date(next.getTime() - istOffset)
}

export type FeedItem = { id: string; at: Date; who: string; bot: boolean; text: string; href: string | null; fail?: boolean }

// People and agents in one stream: activities on leads plus built-in agent runs.
export async function activityFeed(limit = 8, me?: { id: string }): Promise<FeedItem[]> {
  const db = getDb()
  const [acts, runs] = await Promise.all([
    db
      .select({ id: activities.id, kind: activities.kind, body: activities.body, createdAt: activities.createdAt, userId: activities.userId, userName: users.name, agentName: agents.name, actorLabel: activities.actorLabel, leadId: activities.leadId, leadTitle: leads.title, contactName: contacts.name, contactEmail: contacts.email })
      .from(activities)
      .leftJoin(contacts, eq(contacts.id, activities.contactId))
      .leftJoin(users, eq(users.id, activities.userId))
      .leftJoin(agents, eq(agents.id, activities.agentId))
      .leftJoin(leads, eq(leads.id, activities.leadId))
      .orderBy(desc(activities.createdAt))
      .limit(limit),
    db
      .select({ id: agentRuns.id, agentKey: agentRuns.agentKey, status: agentRuns.status, startedAt: agentRuns.startedAt, leadId: agentRuns.leadId, leadTitle: leads.title })
      .from(agentRuns)
      .leftJoin(leads, eq(leads.id, agentRuns.leadId))
      .orderBy(desc(agentRuns.startedAt))
      .limit(limit),
  ])
  const nameOf = (key: string) => builtinDefs.find((d) => d.key === key)?.name ?? key
  const items: FeedItem[] = [
    ...acts.map((a) => {
      const agentWho = a.agentName ?? (a.actorLabel && !a.userName ? a.actorLabel : null)
      const isMe = Boolean(me && a.userId === me.id)
      const who = isMe ? 'You' : (a.userName ?? agentWho ?? (a.kind === 'intake' ? a.contactName || a.contactEmail || 'Someone on the website' : 'Someone'))
      const text = a.kind === 'intake' ? a.leadTitle ? `sent an enquiry: ${a.leadTitle}` : 'sent an enquiry from the website' : describe(a.kind, a.body, a.leadTitle)
      return { id: a.id, at: a.createdAt, who, bot: !a.userName && Boolean(agentWho), text, href: a.leadId ? `/leads/${a.leadId}` : null }
    }),
    ...runs.map((r) => ({
      id: r.id,
      at: r.startedAt,
      who: nameOf(r.agentKey),
      bot: true,
      fail: r.status === 'error' || r.status === 'failed',
      text: `${r.status === 'running' ? 'is working' : r.status === 'done' ? 'ran' : 'could not finish'}${r.leadTitle ? ` on ${r.leadTitle}` : ''}`,
      href: `/agents/${r.agentKey}`,
    })),
  ]
  return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit)
}

function describe(kind: string, body: string, leadTitle: string | null) {
  const on = leadTitle ? ` on ${leadTitle}` : ''
  const short = body.length > 110 ? `${body.slice(0, 107).trimEnd()}...` : body
  if (kind === 'stage') return `${short.charAt(0).toLowerCase()}${short.slice(1)}${on}`
  if (kind === 'task') return `${short.charAt(0).toLowerCase()}${short.slice(1)}${on}`
  return `added a note${on}: ${short}`
}

// The newest finished digest, or failing that the newest finished triage, for the brief at the top of Home.
export async function latestBrief() {
  const db = getDb()
  for (const key of ['digest', 'triage'] as const) {
    const [run] = await db
      .select({ id: agentRuns.id, agentKey: agentRuns.agentKey, output: agentRuns.output, sources: agentRuns.sources, startedAt: agentRuns.startedAt, finishedAt: agentRuns.finishedAt, leadId: agentRuns.leadId })
      .from(agentRuns)
      .where(and(eq(agentRuns.agentKey, key), eq(agentRuns.status, 'done'), sql`length(${agentRuns.output}) > 0`))
      .orderBy(desc(agentRuns.startedAt))
      .limit(1)
    if (run) return run
  }
  return null
}

// Plain numbers for the computed brief when no agent has written one.
export async function briefNumbers() {
  const db = getDb()
  const since = new Date(Date.now() - 86_400_000)
  const today = todayIso()
  const [[recent], [overdue], [dueToday]] = await Promise.all([
    db.select({ n: count() }).from(leads).where(gte(leads.createdAt, since)),
    db.select({ n: count() }).from(tasks).where(and(eq(tasks.done, false), sql`${tasks.dueDate} < ${today}`)),
    db.select({ n: count() }).from(tasks).where(and(eq(tasks.done, false), eq(tasks.dueDate, today))),
  ])
  return { newLeads24h: recent?.n ?? 0, overdueTasks: overdue?.n ?? 0, dueToday: dueToday?.n ?? 0 }
}
