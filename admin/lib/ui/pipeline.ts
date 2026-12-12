// Read-only helpers for the pipeline pages (leads, people, organisations, tasks). No writes here.
import 'server-only'
import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm'
import { getDb, schema } from '@/db'

export { leadType, type LeadType } from './lead-type'

const { leads, activities, tasks, users, agents } = schema

export type TimelineItem = {
  id: string
  kind: string
  body: string
  createdAt: Date
  userName: string | null
  agentName: string | null
  actorLabel: string | null
  leadId: string | null
  leadTitle: string | null
}

const timelineSelect = {
  id: activities.id,
  kind: activities.kind,
  body: activities.body,
  createdAt: activities.createdAt,
  userName: users.name,
  agentName: agents.name,
  actorLabel: activities.actorLabel,
  leadId: leads.id,
  leadTitle: leads.title,
}

// Everything that happened with one person, across all their leads.
export async function contactTimeline(contactId: string, limit = 60): Promise<TimelineItem[]> {
  return getDb()
    .select(timelineSelect)
    .from(activities)
    .leftJoin(users, eq(users.id, activities.userId))
    .leftJoin(agents, eq(agents.id, activities.agentId))
    .leftJoin(leads, eq(leads.id, activities.leadId))
    .where(eq(activities.contactId, contactId))
    .orderBy(desc(activities.createdAt))
    .limit(limit)
}

// Everything that happened on an organisation's leads.
export async function organisationTimeline(organisationId: string, limit = 60): Promise<TimelineItem[]> {
  return getDb()
    .select(timelineSelect)
    .from(activities)
    .innerJoin(leads, eq(leads.id, activities.leadId))
    .leftJoin(users, eq(users.id, activities.userId))
    .leftJoin(agents, eq(agents.id, activities.agentId))
    .where(eq(leads.organisationId, organisationId))
    .orderBy(desc(activities.createdAt))
    .limit(limit)
}

export type LeadTask = { id: string; title: string; dueDate: string | null; done: boolean; leadId: string | null; leadTitle: string | null; assigneeName: string | null }

// A lead's tasks with the assignee's name, open first.
export async function leadTasks(leadId: string): Promise<LeadTask[]> {
  return getDb()
    .select({ id: tasks.id, title: tasks.title, dueDate: tasks.dueDate, done: tasks.done, leadId: leads.id, leadTitle: leads.title, assigneeName: users.name })
    .from(tasks)
    .leftJoin(leads, eq(leads.id, tasks.leadId))
    .leftJoin(users, eq(users.id, tasks.assigneeId))
    .where(eq(tasks.leadId, leadId))
    .orderBy(asc(tasks.done), sql`${tasks.dueDate} asc nulls last`, desc(tasks.createdAt))
}

// Lead counts per stage for the filter tabs (all leads, whatever the other filters).
export async function stageCounts() {
  const rows = await getDb().select({ stage: leads.stage, n: count() }).from(leads).groupBy(leads.stage)
  return new Map(rows.map((row) => [row.stage as string, row.n]))
}

// Open leads per organisation and contact, for the list pages.
export async function openLeadCounts(kind: 'organisation' | 'contact', ids: string[]) {
  if (!ids.length) return new Map<string, number>()
  const column = kind === 'organisation' ? leads.organisationId : leads.contactId
  const rows = await getDb()
    .select({ id: column, n: count() })
    .from(leads)
    .where(and(inArray(column, ids), inArray(leads.stage, ['new', 'contacted', 'proposal'])))
    .groupBy(column)
  return new Map(rows.map((row) => [row.id as string, row.n]))
}

// The open tasks and the most recently completed ones, for the grouped Tasks page.
export async function tasksForBoard() {
  const db = getDb()
  const select = {
    id: tasks.id,
    title: tasks.title,
    dueDate: tasks.dueDate,
    done: tasks.done,
    completedAt: tasks.completedAt,
    leadId: leads.id,
    leadTitle: leads.title,
    assigneeName: users.name,
  }
  const [open, done] = await Promise.all([
    db
      .select(select)
      .from(tasks)
      .leftJoin(leads, eq(leads.id, tasks.leadId))
      .leftJoin(users, eq(users.id, tasks.assigneeId))
      .where(eq(tasks.done, false))
      .orderBy(sql`${tasks.dueDate} asc nulls last`, desc(tasks.createdAt))
      .limit(300),
    db
      .select(select)
      .from(tasks)
      .leftJoin(leads, eq(leads.id, tasks.leadId))
      .leftJoin(users, eq(users.id, tasks.assigneeId))
      .where(eq(tasks.done, true))
      .orderBy(sql`${tasks.completedAt} desc nulls last`)
      .limit(15),
  ])
  return { open, done }
}

