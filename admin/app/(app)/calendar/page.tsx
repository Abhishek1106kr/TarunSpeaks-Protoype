import type { Metadata } from 'next'
import Link from 'next/link'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { EmptyState } from '@/components/ui'
import { createSessionAction } from '@/lib/actions/calendar'
import { requireUser } from '@/lib/auth'
import { listCalendar, monthRange, sessionKinds, weekRange, type CalendarSession, type CalendarTask } from '@/lib/calendar'
import { listLeads } from '@/lib/crm'
import { todayIso } from '@/lib/format'

export const metadata: Metadata = { title: 'Calendar' }

type View = 'month' | 'week'
type Event = { key: string; kind: string; title: string; href: string | null; sub: string; done?: boolean; overdue?: boolean; status?: string }

const kindLabel: Record<string, string> = { keynote: 'Keynote', workshop: 'Workshop', training: 'Training day', session: 'Session', task: 'Task due' }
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

function eventsByDay(sessions: CalendarSession[], tasks: CalendarTask[], today: string) {
  const map = new Map<string, Event[]>()
  const push = (day: string, event: Event) => map.set(day, [...(map.get(day) ?? []), event])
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
  const [{ sessions, tasks }, leads] = await Promise.all([listCalendar(range.from, range.to), listLeads({ limit: 100 })])
  const byDay = eventsByDay(sessions, tasks, today)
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
          <p>Sessions booked or pencilled in, and task due dates. Select an event to open its lead.</p>
        </div>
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
            Sessions and task due dates appear here. Add a session, or give a task a due date.
          </EmptyState>
        )}
      </section>
    </div>
  )
}
