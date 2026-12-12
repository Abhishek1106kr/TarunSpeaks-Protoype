// CRM reads and writes used by the built-in agents (and their shared tool layer).
import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { leadExists, listTasks, type Actor } from './crm'
import { todayIso } from './format'
import { openStages } from './labels'

const { leads, contacts, organisations, activities, tasks, engagements, approvals, agentAudit } = schema

// Open leads with no activity for `days` days, or with an overdue open task. Used by the Follow-up agent.
export async function listStaleLeads(days: number) {
  const cutoff = new Date(Date.now() - days * 86_400_000)
  const rows = await getDb()
    .select({
      id: leads.id,
      title: leads.title,
      stage: leads.stage,
      contactName: contacts.name,
      contactEmail: contacts.email,
      organisationName: organisations.name,
      lastActivity: sql<string | null>`(select max(${activities.createdAt}) from ${activities} where ${activities.leadId} = ${leads.id})`,
      overdueTasks: sql<number>`(select count(*)::int from ${tasks} where ${tasks.leadId} = ${leads.id} and ${tasks.done} = false and ${tasks.dueDate} < ${todayIso()})`,
    })
    .from(leads)
    .innerJoin(contacts, eq(contacts.id, leads.contactId))
    .leftJoin(organisations, eq(organisations.id, leads.organisationId))
    .where(inArray(leads.stage, openStages))
    .orderBy(asc(leads.updatedAt))
    .limit(100)
  return rows.filter((row) => row.overdueTasks > 0 || !row.lastActivity || new Date(row.lastActivity) < cutoff)
}

// Facts for the weekly digest, from CRM data only.
export async function weeklyStats(since = new Date(Date.now() - 7 * 86_400_000)) {
  const db = getDb()
  const [newLeads, stageMoves, overdue, pending, agentCalls] = await Promise.all([
    db.select({ source: leads.source, interest: leads.interest, n: count() }).from(leads).where(sql`${leads.createdAt} >= ${since}`).groupBy(leads.source, leads.interest),
    db
      .select({ body: activities.body, leadTitle: leads.title, at: activities.createdAt })
      .from(activities)
      .innerJoin(leads, eq(leads.id, activities.leadId))
      .where(and(eq(activities.kind, 'stage'), sql`${activities.createdAt} >= ${since}`))
      .orderBy(desc(activities.createdAt))
      .limit(50),
    listTasks({ status: 'open', due: 'overdue', limit: 50 }),
    db.select({ n: count() }).from(approvals).where(eq(approvals.status, 'pending')),
    db.select({ agent: agentAudit.agentName, n: count() }).from(agentAudit).where(sql`${agentAudit.createdAt} >= ${since}`).groupBy(agentAudit.agentName),
  ])
  return {
    since: since.toISOString(),
    newLeads,
    stageMoves,
    won: stageMoves.filter((m) => m.body.endsWith('to Won')).length,
    lost: stageMoves.filter((m) => m.body.endsWith('to Lost')).length,
    overdueTasks: overdue.map((t) => ({ title: t.title, dueDate: t.dueDate, lead: t.leadTitle })),
    pendingApprovals: pending[0]?.n ?? 0,
    agentCalls,
  }
}

export type Triage = { category: string; buyerType: string; fitScore: number; fitReason: string; suggestedOwner?: string; nextStep: string; spam: boolean }

export async function setLeadTriage(leadId: string, triage: Triage, actor: Actor) {
  const lead = await leadExists(leadId)
  if (!lead) return null
  const db = getDb()
  await db
    .update(leads)
    .set({ details: sql`${leads.details} || ${JSON.stringify({ triage: { ...triage, at: new Date().toISOString() } })}::jsonb`, updatedAt: new Date() })
    .where(eq(leads.id, leadId))
  const body = `Triage: ${triage.category}, ${triage.buyerType}, fit ${triage.fitScore} of 5 (${triage.fitReason}).${triage.spam ? ' Flagged as likely spam.' : ''} Next step: ${triage.nextStep}${triage.suggestedOwner ? ` Suggested owner: ${triage.suggestedOwner}.` : ''}`
  await db.insert(activities).values({ leadId, contactId: lead.contactId, kind: 'note', body, ...actor })
  return { ok: true }
}

export async function listEngagements(from: string, to: string) {
  return getDb()
    .select({ id: engagements.id, title: engagements.title, kind: engagements.kind, startsOn: engagements.startsOn, endsOn: engagements.endsOn, city: engagements.city, status: engagements.status, leadId: engagements.leadId })
    .from(engagements)
    .where(and(sql`coalesce(${engagements.endsOn}, ${engagements.startsOn}) >= ${from}`, sql`${engagements.startsOn} <= ${to}`))
    .orderBy(asc(engagements.startsOn))
}

export async function createEngagement(
  input: { title: string; kind: string; leadId?: string | null; startsOn: string; endsOn?: string | null; city?: string | null; notes?: string | null; status?: string },
  actor: Actor,
) {
  const lead = input.leadId ? await leadExists(input.leadId) : null
  if (input.leadId && !lead) return null
  const db = getDb()
  const [row] = await db
    .insert(engagements)
    .values({ title: input.title, kind: input.kind, leadId: lead?.id ?? null, startsOn: input.startsOn, endsOn: input.endsOn || null, city: input.city || null, notes: input.notes || null, status: input.status ?? 'tentative' })
    .returning()
  if (lead) await db.insert(activities).values({ leadId: lead.id, contactId: lead.contactId, kind: 'task', body: `Session pencilled in (${row.status}): ${row.title}, ${row.startsOn}${row.city ? `, ${row.city}` : ''}`, ...actor })
  return row
}
