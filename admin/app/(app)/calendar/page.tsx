import type { Metadata } from 'next'
import Link from 'next/link'
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Video } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { MeetingForm } from '@/components/MeetingForm'
import { EmptyState } from '@/components/ui'
import { createSessionAction } from '@/lib/actions/calendar'
import { requireUser } from '@/lib/auth'
import { listCalendar, monthRange, sessionKinds, weekRange, type CalendarSession, type CalendarTask } from '@/lib/calendar'
import { listLeads } from '@/lib/crm'
import { todayIso } from '@/lib/format'
import { appTimeZone, listMeetingsWithGoogle, suggestedStart, zonedParts, zonedToDate, type ExternalEvent, type Meeting } from '@/lib/meetings'

export const metadata: Metadata = { title: 'Calendar' }

type View = 'month' | 'week'
type Event = { key: string; kind: string; title: string; href: string | null; sub: string; done?: boolean; overdue?: boolean; status?: string; external?: boolean }

const kindLabel: Record<string, string> = { keynote: 'Keynote', workshop: 'Workshop', training: 'Training day', session: 'Session', meeting: 'Meeting', google: 'Google Calendar', task: 'Task due' }
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const isoDate = /^\d{4}-\d{2}-\d{2}$/

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`)
const toIso = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (iso: string, n: number) => {
  const d = toDate(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return toIso(d)
}
const addMonths = (iso: string, n: number) => {
  const d = toDate(iso)
  return toIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)))
}
const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: 'UTC' }).format(toDate(iso))
const daysBetween = (from: string, to: string) => {
  const out: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

function eventsByDay(sessions: CalendarSession[], tasks: CalendarTask[], today: string, meetings: Meeting[] = [], external: ExternalEvent[] = []) {
  const map = new Map<string, Event[]>()
  const push = (day: string, event: Event) => map.set(day, [...(map.get(day) ?? []), event])
  for (const m of meetings) {
    const { day, time } = zonedParts(m.startsAt)
    const cancelled = m.status === 'cancelled'
    push(day, { key: m.id, kind: 'meeting', title: `${time} ${m.title}`, href: `/calendar/meetings/${m.id}`, sub: [cancelled ? 'Cancelled' : 'Meeting', `${Math.round((m.endsAt.getTime() - m.startsAt.getTime()) / 60_000)} min`, m.meetLink ? 'Google Meet' : m.location].filter(Boolean).join(', '), status: cancelled ? 'cancelled' : undefined })
  }
  for (const g of external) {
    if (g.startsAt) {
      const { day, time } = zonedParts(g.startsAt)
      push(day, { key: `g-${g.id}`, kind: 'google', title: `${time} ${g.title}`, href: g.htmlLink, sub: ['Google Calendar', g.meetLink ? 'Google Meet' : g.location].filter(Boolean).join(', '), external: true })
    } else if (g.allDay) {
      const last = g.allDayEnd && g.allDayEnd > g.allDay ? addDays(g.allDayEnd, -1) : g.allDay
      for (const day of daysBetween(g.allDay, last)) push(day, { key: `g-${g.id}-${day}`, kind: 'google', title: g.title, href: g.htmlLink, sub: 'Google Calendar, all day', external: true })
    }
  }
  for (const s of sessions) {
    const kind = sessionKinds.includes(s.kind as (typeof sessionKinds)[number]) ? s.kind : 'session'
    const where = [s.venue, s.city].filter(Boolean).join(', ')
    for (const day of daysBetween(s.startsOn, s.endsOn && s.endsOn > s.startsOn ? s.endsOn : s.startsOn)) {
      push(day, { key: `${s.id}-${day}`, kind, title: s.title, href: s.leadId ? `/leads/${s.leadId}` : null, sub: [kindLabel[kind], s.status, where].filter(Boolean).join(', '), status: s.status })
    }
  }
  for (const t of tasks) {
    push(t.dueDate, { key: t.id, kind: 'task', title: t.title, href: t.leadId ? `/leads/${t.leadId}` : '/tasks', sub: [t.done ? 'Done' : t.dueDate < today ? 'Overdue' : 'Due', t.leadTitle].filter(Boolean).join(', '), done: t.done, overdue: !t.done && t.dueDate < today })
  }
  return map
}

function EventChip({ event }: { event: Event }) {
  const body = (
    <>
      <span className="cal-swatch" aria-hidden="true" />
      <span className="cal-event-title">{event.title}</span>
    </>
  )
  const label = `${event.title}, ${event.sub}`
  if (event.href && event.external) {
    return (
      <a className="cal-event" href={event.href} target="_blank" rel="noreferrer" data-kind={event.kind} title={label} aria-label={`${label} (opens Google Calendar)`}>
        {body}
      </a>
    )
  }
  return event.href ? (
    <Link className="cal-event" href={event.href} data-kind={event.kind} data-done={event.done ? 'true' : undefined} data-overdue={event.overdue ? 'true' : undefined} data-status={event.status} title={label} aria-label={label}>
      {body}
    </Link>
  ) : (
    <span className="cal-event" data-kind={event.kind} data-status={event.status} title={label}>
      {body}
      <span className="visually-hidden">, {event.sub}</span>
    </span>
  )
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser()
  const sp = await searchParams
  const today = todayIso()
  const view: View = sp.view === 'week' ? 'week' : 'month'
  const anchor = typeof sp.date === 'string' && isoDate.test(sp.date) && !Number.isNaN(toDate(sp.date).getTime()) ? sp.date : today

  const a = toDate(anchor)
  const month = monthRange(a.getUTCFullYear(), a.getUTCMonth() + 1)
  const range = view === 'month' ? { from: month.from, to: month.to } : weekRange(anchor)
  const rangeStart = zonedToDate(`${range.from}T00:00`) ?? toDate(range.from)
  const rangeEnd = zonedToDate(`${addDays(range.to, 1)}T00:00`) ?? toDate(addDays(range.to, 1))
  const [{ sessions, tasks }, leads, google] = await Promise.all([listCalendar(range.from, range.to), listLeads({ limit: 100 }), listMeetingsWithGoogle(rangeStart, rangeEnd)])
  const byDay = eventsByDay(sessions, tasks, today, google.meetings, google.external)
  const timeZone = appTimeZone()
  const defaultStart = anchor === today ? suggestedStart() : `${anchor}T10:00`
  const days = daysBetween(range.from, range.to)

  const prev = view === 'month' ? addMonths(anchor, -1) : addDays(anchor, -7)
  const next = view === 'month' ? addMonths(anchor, 1) : addDays(anchor, 7)
  const href = (v: View, date: string) => `/calendar?view=${v}&date=${date}`
  const title = view === 'month' ? fmt(anchor, { month: 'long', year: 'numeric' }) : `${fmt(range.from, { day: 'numeric', month: 'short' })} to ${fmt(range.to, { day: 'numeric', month: 'short', year: 'numeric' })}`
  const agendaDays = days.filter((d) => (view === 'week' || (d >= month.monthFrom && d <= month.monthTo)) && byDay.has(d))
  const kindsShown = [...new Set([...byDay.values()].flat().map((e) => e.kind))]

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Calendar</h1>
          <p>Meetings, sessions booked or pencilled in, and task due dates{google.connected ? ', with events from Google Calendar' : ''}. Select an event to open it.</p>
        </div>
        <div className="cal-actions">
        <details className="disclosure cal-add">
          <summary className="btn btn-primary">
            <Video className="icon-sm" aria-hidden="true" />
            Schedule meeting
          </summary>
          <div className="cal-add-pop">
            <MeetingForm connected={google.connected && !google.googleError} timeZone={timeZone} leads={leads.rows.map((l) => ({ id: l.id, title: l.title }))} defaults={{ start: defaultStart }} />
          </div>
        </details>
        <details className="disclosure cal-add">
          <summary className="btn btn-quiet">
            <Plus className="icon-sm" aria-hidden="true" />
            Add session
          </summary>
          <div className="cal-add-pop">
            <ActionForm action={createSessionAction} submitLabel="Add session" pendingLabel="Adding">
              <label className="field">
                <span>Title</span>
                <input className="input" name="title" required maxLength={200} />
              </label>
              <div className="cal-add-row">
                <label className="field">
                  <span>Kind</span>
                  <select className="select" name="kind" defaultValue="keynote">
                    {sessionKinds.map((k) => (
                      <option key={k} value={k}>
                        {kindLabel[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Status</span>
                  <select className="select" name="status" defaultValue="tentative">
                    <option value="tentative">Tentative</option>
                    <option value="confirmed">Confirmed</option>
                  </select>
                </label>
              </div>
              <div className="cal-add-row">
                <label className="field">
                  <span>Starts</span>
                  <input className="input" type="date" name="startsOn" required defaultValue={anchor} />
                </label>
                <label className="field">
                  <span>Ends (optional)</span>
                  <input className="input" type="date" name="endsOn" />
                </label>
              </div>
              <label className="field">
                <span>City (optional)</span>
                <input className="input" name="city" maxLength={100} />
              </label>
              <label className="field">
                <span>Lead (optional)</span>
                <select className="select" name="leadId" defaultValue="">
                  <option value="">No lead</option>
                  {leads.rows.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              </label>
            </ActionForm>
          </div>
        </details>
        </div>
      </div>

      {google.googleError ? (
        <p className="notice notice-error" role="alert">
          Google Calendar could not be read: {google.googleError} <Link href="/settings?section=calendar">Check the connection</Link>
        </p>
      ) : !google.connected ? (
        <p className="notice">
          Meetings are kept in the panel only. <Link href="/settings?section=calendar">Connect Google Calendar</Link> to send invitations, add Meet links and see your Google events here.
        </p>
      ) : null}

      <div className="cal-bar">
        <div className="cal-nav">
          <Link className="btn btn-quiet btn-tiny btn-icon" href={href(view, prev)} aria-label={view === 'month' ? 'Previous month' : 'Previous week'}>
            <ChevronLeft className="icon-sm" aria-hidden="true" />
          </Link>
          <Link className="btn btn-quiet btn-tiny btn-icon" href={href(view, next)} aria-label={view === 'month' ? 'Next month' : 'Next week'}>
            <ChevronRight className="icon-sm" aria-hidden="true" />
          </Link>
          <h2 className="cal-title">{title}</h2>
          {anchor !== today ? (
            <Link className="btn btn-quiet btn-tiny" href={href(view, today)}>
              Today
            </Link>
          ) : null}
        </div>
        <nav className="segmented" aria-label="Calendar view">
          <Link href={href('month', anchor)} aria-current={view === 'month' ? 'page' : undefined}>
            Month
          </Link>
          <Link href={href('week', anchor)} aria-current={view === 'week' ? 'page' : undefined}>
            Week
          </Link>
        </nav>
      </div>

      {kindsShown.length ? (
        <ul className="cal-legend" aria-label="Event kinds">
          {kindsShown.map((k) => (
            <li key={k} data-kind={k}>
              <span className="cal-swatch" aria-hidden="true" />
              {kindLabel[k] ?? k}
            </li>
          ))}
        </ul>
      ) : null}

      <table className="cal-grid" data-view={view}>
        <caption className="visually-hidden">{title}</caption>
        <thead>
          <tr>
            {weekdays.map((d) => (
              <th key={d} scope="col">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: days.length / 7 }, (_, w) => (
            <tr key={w}>
              {days.slice(w * 7, w * 7 + 7).map((day) => {
                const events = byDay.get(day) ?? []
                const outside = view === 'month' && (day < month.monthFrom || day > month.monthTo)
                const max = view === 'month' ? 3 : 12
                return (
                  <td key={day} data-outside={outside ? 'true' : undefined} data-today={day === today ? 'true' : undefined}>
                    <span className="cal-date num">
                      <span className="visually-hidden">{fmt(day, { weekday: 'long', day: 'numeric', month: 'long' })}{day === today ? ', today' : ''}</span>
                      <span aria-hidden="true">{view === 'week' ? fmt(day, { day: 'numeric', month: 'short' }) : fmt(day, { day: 'numeric' })}</span>
                    </span>
                    {events.length ? (
                      <span className="cal-events">
                        {events.slice(0, max).map((e) => (
                          <EventChip key={e.key} event={e} />
                        ))}
                        {events.length > max ? (
                          <Link className="cal-more" href={href('week', day)}>
                            {events.length - max} more
                          </Link>
                        ) : null}
                      </span>
                    ) : null}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <section className="cal-agenda" aria-labelledby="agenda-title">
        <h2 id="agenda-title" className="visually-hidden">
          Agenda
        </h2>
        {agendaDays.length ? (
          <ol className="cal-agenda-days">
            {agendaDays.map((day) => (
              <li key={day}>
                <h3 className="cal-agenda-date" data-today={day === today ? 'true' : undefined}>
                  {fmt(day, { weekday: 'short', day: 'numeric', month: 'short' })}
                  {day === today ? <span className="meta"> Today</span> : null}
                </h3>
                <ul className="cal-agenda-events">
                  {(byDay.get(day) ?? []).map((e) => (
                    <li key={e.key}>
                      <EventChip event={e} />
                      <span className="meta">{e.sub}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        ) : (
          <EmptyState icon={CalendarDays} title={view === 'month' ? 'Nothing this month' : 'Nothing this week'}>
            Meetings, sessions and task due dates appear here. Schedule a meeting, add a session, or give a task a due date.
          </EmptyState>
        )}
      </section>
    </div>
  )
}
