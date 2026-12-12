// Calendar data: sessions (keynotes, workshops, training days; table "engagements") and tasks by due date.
import { and, asc, eq, isNotNull, sql } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { leadExists, type Actor } from './crm'

const { engagements, tasks, leads } = schema

export const sessionKinds = ['keynote', 'workshop', 'training', 'session'] as const
export const sessionStatuses = ['tentative', 'confirmed', 'cancelled'] as const
export type SessionKind = (typeof sessionKinds)[number]
export type SessionStatus = (typeof sessionStatuses)[number]

export type CalendarSession = {
  id: string
  title: string
  kind: string
  status: string
  startsOn: string
  endsOn: string | null
  city: string | null
  venue: string | null
  notes: string | null
  leadId: string | null
  leadTitle: string | null
}
export type CalendarTask = { id: string; title: string; dueDate: string; done: boolean; leadId: string | null; leadTitle: string | null }

const iso = (d: Date) => d.toISOString().slice(0, 10)

// Inclusive date ranges (YYYY-MM-DD). Month view pads to whole weeks starting Monday.
export function monthRange(year: number, month1to12: number) {
  const first = new Date(Date.UTC(year, month1to12 - 1, 1))
  const last = new Date(Date.UTC(year, month1to12, 0))
  const start = new Date(first)
  start.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7))
  const end = new Date(last)
  end.setUTCDate(last.getUTCDate() + ((7 - last.getUTCDay()) % 7))
  return { from: iso(start), to: iso(end), monthFrom: iso(first), monthTo: iso(last) }
}

export function weekRange(anyDay: string) {
  const d = new Date(`${anyDay}T00:00:00Z`)
  const start = new Date(d)
  start.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  const end = new Date(start)
  end.setUTCDate(start.getUTCDate() + 6)
  return { from: iso(start), to: iso(end) }
}

export async function listCalendar(from: string, to: string): Promise<{ sessions: CalendarSession[]; tasks: CalendarTask[] }> {
  const db = getDb()
  const [sessions, dueTasks] = await Promise.all([
    db
      .select({
        id: engagements.id,
        title: engagements.title,
        kind: engagements.kind,
        status: engagements.status,
        startsOn: engagements.startsOn,
        endsOn: engagements.endsOn,
        city: engagements.city,
        venue: engagements.venue,
        notes: engagements.notes,
        leadId: engagements.leadId,
        leadTitle: leads.title,
      })
      .from(engagements)
      .leftJoin(leads, eq(leads.id, engagements.leadId))
      .where(and(sql`coalesce(${engagements.endsOn}, ${engagements.startsOn}) >= ${from}`, sql`${engagements.startsOn} <= ${to}`))
      .orderBy(asc(engagements.startsOn)),
    db
      .select({ id: tasks.id, title: tasks.title, dueDate: tasks.dueDate, done: tasks.done, leadId: tasks.leadId, leadTitle: leads.title })
      .from(tasks)
      .leftJoin(leads, eq(leads.id, tasks.leadId))
      .where(and(isNotNull(tasks.dueDate), sql`${tasks.dueDate} >= ${from}`, sql`${tasks.dueDate} <= ${to}`))
      .orderBy(asc(tasks.dueDate)),
  ])
  return { sessions, tasks: dueTasks as CalendarTask[] }
}

export type SessionInput = { title: string; kind: SessionKind; status?: SessionStatus; startsOn: string; endsOn?: string | null; city?: string | null; venue?: string | null; notes?: string | null; leadId?: string | null }

export async function createSession(input: SessionInput, actor: Actor) {
  const lead = input.leadId ? await leadExists(input.leadId) : null
  if (input.leadId && !lead) return null
  const db = getDb()
  const [row] = await db
    .insert(engagements)
    .values({ title: input.title, kind: input.kind, status: input.status ?? 'tentative', startsOn: input.startsOn, endsOn: input.endsOn || null, city: input.city || null, venue: input.venue || null, notes: input.notes || null, leadId: lead?.id ?? null })
    .returning()
  if (lead) {
    const where = [row.venue, row.city].filter(Boolean).join(', ')
    await db.insert(schema.activities).values({ leadId: lead.id, contactId: lead.contactId, kind: 'task', body: `Session added (${row.status}): ${row.title}, ${row.startsOn}${where ? `, ${where}` : ''}`, ...actor })
  }
  return row
}

export async function updateSession(id: string, patch: Partial<SessionInput>) {
  const values: Partial<typeof engagements.$inferInsert> = {}
  for (const key of ['title', 'kind', 'status', 'startsOn', 'endsOn', 'city', 'venue', 'notes', 'leadId'] as const) if (key in patch) (values as Record<string, unknown>)[key] = patch[key] ?? null
  const [row] = await getDb().update(engagements).set(values).where(eq(engagements.id, id)).returning()
  return row ?? null
}

export async function deleteSession(id: string) {
  const rows = await getDb().delete(engagements).where(eq(engagements.id, id)).returning({ id: engagements.id })
  return rows.length > 0
}
