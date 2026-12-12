import 'server-only'
import { and, asc, eq, gte, lt } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { addNote, type Actor } from './crm'
import { deleteEvent, getConnection, getEvent, GoogleCalendarError, insertEvent, listEvents, meetLinkOf, patchEvent, type GoogleEvent, type MeetingEventInput } from './google-calendar'

// Meetings scheduled from the panel, mirrored to the connected Google Calendar. The panel's row is the
// record; Google is kept in step on every change, and changes made in Google (moved or cancelled) are
// pulled back whenever the calendar is read.

const { meetings } = schema
export type Meeting = typeof meetings.$inferSelect

export const appTimeZone = () => process.env.APP_TIMEZONE || 'Asia/Kolkata'

// Offset (minutes) of a time zone at a given instant, e.g. +330 for Asia/Kolkata.
function zoneOffset(at: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  )
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second))
  return Math.round((asUtc - at.getTime()) / 60_000)
}

// 'YYYY-MM-DDTHH:mm' wall time in the panel's time zone to an instant.
export function zonedToDate(local: string, timeZone = appTimeZone()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local)
  if (!m) return null
  const guess = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]))
  const first = guess - zoneOffset(new Date(guess), timeZone) * 60_000
  const date = new Date(guess - zoneOffset(new Date(first), timeZone) * 60_000)
  return Number.isNaN(date.getTime()) ? null : date
}

// An instant as 'YYYY-MM-DD' and 'HH:mm' in the panel's time zone.
export function zonedParts(at: Date, timeZone = appTimeZone()) {
  const shifted = new Date(at.getTime() + zoneOffset(at, timeZone) * 60_000).toISOString()
  return { day: shifted.slice(0, 10), time: shifted.slice(11, 16), local: shifted.slice(0, 16) }
}

export type MeetingInput = {
  title: string
  description?: string | null
  location?: string | null
  startsAt: Date
  endsAt: Date
  attendees: string[]
  withMeet: boolean
  leadId?: string | null
}

const eventInput = (row: Meeting): MeetingEventInput => ({
  meetingId: row.id,
  title: row.title,
  description: row.description,
  location: row.location,
  startsAt: row.startsAt,
  endsAt: row.endsAt,
  attendees: row.attendees,
  withMeet: row.withMeet,
})

const errorText = (err: unknown) => (err instanceof GoogleCalendarError ? err.message : 'Google Calendar could not be reached.')

async function save(id: string, patch: Partial<Meeting>) {
  const [row] = await getDb().update(meetings).set({ ...patch, updatedAt: new Date() }).where(eq(meetings.id, id)).returning()
  return row
}

function fromGoogle(event: GoogleEvent) {
  return { googleEventId: event.id, googleHtmlLink: event.htmlLink ?? null, meetLink: meetLinkOf(event), syncError: null }
}

const timeText = (at: Date) => {
  const p = zonedParts(at)
  return `${new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${p.day}T00:00:00Z`))} at ${p.time}`
}

export async function createMeeting(input: MeetingInput, actor: Actor): Promise<{ meeting: Meeting; synced: boolean; error?: string }> {
  const db = getDb()
  if (input.leadId) {
    const [lead] = await db.select({ id: schema.leads.id }).from(schema.leads).where(eq(schema.leads.id, input.leadId))
    if (!lead) throw new Error('That lead no longer exists.')
  }
  let [row] = await db
    .insert(meetings)
    .values({ ...input, leadId: input.leadId ?? null, createdBy: actor.userId ?? null })
    .returning()

  if (row.leadId) await addNote(row.leadId, `Meeting scheduled: ${row.title}, ${timeText(row.startsAt)}${row.attendees.length ? ` with ${row.attendees.join(', ')}` : ''}.`, actor)

  const conn = await getConnection()
  if (!conn) return { meeting: row, synced: false }
  try {
    row = await save(row.id, fromGoogle(await insertEvent(conn, eventInput(row))))
    return { meeting: row, synced: true }
  } catch (err) {
    const error = errorText(err)
    row = await save(row.id, { syncError: error })
    return { meeting: row, synced: false, error }
  }
}

export async function updateMeeting(id: string, input: MeetingInput): Promise<{ meeting: Meeting; synced: boolean; error?: string } | null> {
  const [before] = await getDb().select().from(meetings).where(eq(meetings.id, id))
  if (!before) return null
  let row = await save(id, { ...input, leadId: input.leadId ?? null })
  const conn = await getConnection()
  if (!conn) return { meeting: row, synced: false }
  try {
    const event = row.googleEventId
      ? await patchEvent(conn, row.googleEventId, eventInput(row), { addMeet: row.withMeet && !before.meetLink })
      : await insertEvent(conn, eventInput(row))
    row = await save(id, event ? fromGoogle(event) : { syncError: null })
    return { meeting: row, synced: true }
  } catch (err) {
    const error = errorText(err)
    row = await save(id, { syncError: error })
    return { meeting: row, synced: false, error }
  }
}

export async function cancelMeeting(id: string, actor: Actor): Promise<{ synced: boolean; error?: string } | null> {
  const [before] = await getDb().select().from(meetings).where(eq(meetings.id, id))
  if (!before) return null
  await save(id, { status: 'cancelled' })
  if (before.leadId && before.status !== 'cancelled') await addNote(before.leadId, `Meeting cancelled: ${before.title}, ${timeText(before.startsAt)}.`, actor)
  const conn = before.googleEventId ? await getConnection() : null
  if (!conn || !before.googleEventId) return { synced: !before.googleEventId }
  try {
    await deleteEvent(conn, before.googleEventId)
    return { synced: true }
  } catch (err) {
    const error = errorText(err)
    await save(id, { syncError: error })
    return { synced: false, error }
  }
}

export async function getMeeting(id: string) {
  const [row] = await getDb().select().from(meetings).where(eq(meetings.id, id))
  return row ?? null
}

export async function listLeadMeetings(leadId: string) {
  return getDb().select().from(meetings).where(eq(meetings.leadId, leadId)).orderBy(asc(meetings.startsAt))
}

export type ExternalEvent = { id: string; title: string; startsAt: Date | null; endsAt: Date | null; allDay: string | null; allDayEnd: string | null; htmlLink: string | null; meetLink: string | null; location: string | null }

// Meetings in [from, to), plus the connected Google calendar's own events in the same range. Changes made in
// Google to the panel's meetings (moved or cancelled there) are written back here.
export async function listMeetingsWithGoogle(from: Date, to: Date): Promise<{ meetings: Meeting[]; external: ExternalEvent[]; connected: boolean; googleError?: string }> {
  const db = getDb()
  const rows = await db.select().from(meetings).where(and(gte(meetings.startsAt, from), lt(meetings.startsAt, to))).orderBy(asc(meetings.startsAt))
  const conn = await getConnection()
  if (!conn) return { meetings: rows, external: [], connected: false }

  let events: GoogleEvent[]
  try {
    events = await listEvents(conn, from, to)
  } catch (err) {
    return { meetings: rows, external: [], connected: true, googleError: errorText(err) }
  }

  const external: ExternalEvent[] = []
  const seen = new Set(events.map((e) => e.id))
  const byEventId = new Map(rows.filter((r) => r.googleEventId).map((r) => [r.googleEventId as string, r]))
  for (const event of events) {
    const mine = event.extendedProperties?.private?.tsMeetingId
    let local = byEventId.get(event.id)
    if (mine && !local) {
      // Moved in Google into this range from outside it: pick up the panel's row and show it here.
      const [moved] = await db.select().from(meetings).where(eq(meetings.googleEventId, event.id))
      if (moved) {
        rows.push(moved)
        local = moved
      }
    }
    if (mine || local) {
      if (!local) continue
      const patch: Partial<Meeting> = {}
      if (event.status === 'cancelled' && local.status !== 'cancelled') patch.status = 'cancelled'
      const start = event.start?.dateTime ? new Date(event.start.dateTime) : null
      const end = event.end?.dateTime ? new Date(event.end.dateTime) : null
      if (event.status !== 'cancelled' && start && end && (start.getTime() !== local.startsAt.getTime() || end.getTime() !== local.endsAt.getTime())) {
        patch.startsAt = start
        patch.endsAt = end
      }
      if (event.status !== 'cancelled' && event.summary && event.summary !== local.title) patch.title = event.summary
      const link = meetLinkOf(event)
      if (link && link !== local.meetLink) patch.meetLink = link
      if (Object.keys(patch).length) {
        const saved = await save(local.id, patch)
        rows.splice(rows.indexOf(local), 1, saved)
      }
      continue
    }
    if (event.status === 'cancelled') continue
    external.push({
      id: event.id,
      title: event.summary || '(No title)',
      startsAt: event.start?.dateTime ? new Date(event.start.dateTime) : null,
      endsAt: event.end?.dateTime ? new Date(event.end.dateTime) : null,
      allDay: event.start?.date ?? null,
      allDayEnd: event.end?.date ?? null,
      htmlLink: event.htmlLink ?? null,
      meetLink: meetLinkOf(event),
      location: event.location ?? null,
    })
  }
  // The panel's meetings Google no longer lists in this range were moved out of it (or deleted) in Google.
  for (const local of [...rows]) {
    if (!local.googleEventId || seen.has(local.googleEventId) || local.status === 'cancelled') continue
    try {
      const event = await getEvent(conn, local.googleEventId)
      const start = event?.start?.dateTime ? new Date(event.start.dateTime) : null
      const end = event?.end?.dateTime ? new Date(event.end.dateTime) : null
      const patch: Partial<Meeting> = !event || event.status === 'cancelled' ? { status: 'cancelled' } : start && end ? { startsAt: start, endsAt: end } : {}
      if (!Object.keys(patch).length) continue
      const saved = await save(local.id, patch)
      const inRange = saved.startsAt >= from && saved.startsAt < to
      rows.splice(rows.indexOf(local), 1, ...(saved.status === 'cancelled' || inRange ? [saved] : []))
    } catch {}
  }
  return { meetings: rows, external, connected: true }
}

// A sensible default start for the form: the next whole hour, plus whole days ahead, in the panel's time zone.
export function suggestedStart(daysAhead = 0) {
  return zonedParts(new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000 + daysAhead * 86_400_000)).local
}
