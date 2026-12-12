import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ChevronLeft, ExternalLink, Video } from 'lucide-react'
import { MeetingForm } from '@/components/MeetingForm'
import { Flag, SectionHead } from '@/components/ui'
import { cancelMeetingAction } from '@/lib/actions/meetings'
import { requireUser } from '@/lib/auth'
import { listLeads } from '@/lib/crm'
import { getConnection } from '@/lib/google-calendar'
import { appTimeZone, getMeeting, zonedParts } from '@/lib/meetings'

export const metadata: Metadata = { title: 'Meeting' }

const dayText = (at: Date) => {
  const p = zonedParts(at)
  return `${new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${p.day}T00:00:00Z`))}, ${p.time}`
}

export default async function MeetingPage({ params }: PageProps<'/calendar/meetings/[id]'>) {
  await requireUser()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const [meeting, calendar, leads] = await Promise.all([getMeeting(id), getConnection(), listLeads({ limit: 100 })])
  if (!meeting) notFound()
  const cancelled = meeting.status === 'cancelled'
  const minutes = Math.round((meeting.endsAt.getTime() - meeting.startsAt.getTime()) / 60_000)
  const lead = meeting.leadId ? leads.rows.find((l) => l.id === meeting.leadId) : null
  const timeZone = appTimeZone()

  return (
    <div className="page">
      <Link className="crumb" href={`/calendar?view=week&date=${zonedParts(meeting.startsAt).day}`}>
        <ChevronLeft className="icon-sm" aria-hidden="true" />
        Calendar
      </Link>
      <div className="page-head">
        <div>
          <h1>{meeting.title}</h1>
          <p>
            {dayText(meeting.startsAt)} ({timeZone}), {minutes} minutes{' '}
            {cancelled ? <Flag tone="red">Cancelled</Flag> : meeting.googleEventId ? <Flag tone="green">In Google Calendar</Flag> : <Flag tone="off">Panel only</Flag>}
          </p>
        </div>
        <div className="st-actions">
          {meeting.meetLink && !cancelled ? (
            <a className="btn btn-primary" href={meeting.meetLink} target="_blank" rel="noreferrer">
              <Video className="icon-sm" aria-hidden="true" />
              Join Google Meet
            </a>
          ) : null}
          {meeting.googleHtmlLink ? (
            <a className="btn btn-quiet" href={meeting.googleHtmlLink} target="_blank" rel="noreferrer">
              <ExternalLink className="icon-sm" aria-hidden="true" />
              Open in Google Calendar
            </a>
          ) : null}
        </div>
      </div>

      {meeting.syncError ? (
        <p className="notice notice-error" role="alert">
          Google Calendar was not updated: {meeting.syncError} Save the meeting again to retry.
        </p>
      ) : null}

      <section className="d3-section" aria-labelledby="who-title">
        <SectionHead id="who-title" title="Guests" meta={meeting.attendees.length || undefined} />
        {meeting.attendees.length ? (
          <ul className="st-recipients">
            {meeting.attendees.map((email) => (
              <li key={email}>
                <a className="st-recipient" href={`mailto:${email}`}>
                  {email}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="meta">No guests.</p>
        )}
        {lead ? (
          <p className="meta">
            Lead: <Link href={`/leads/${lead.id}`}>{lead.title}</Link>
          </p>
        ) : null}
        {meeting.location ? <p className="meta">Location: {meeting.location}</p> : null}
        {meeting.description ? <p className="meeting-agenda">{meeting.description}</p> : null}
      </section>

      {cancelled ? null : (
        <>
          <section className="d3-section" aria-labelledby="edit-title">
            <SectionHead id="edit-title" title="Change the meeting" />
            <p className="meta">{meeting.googleEventId ? 'Changes are sent to every guest as an updated invitation.' : 'Saving also adds the meeting to Google Calendar once it is connected.'}</p>
            <div className="meeting-edit">
              <MeetingForm
                connected={Boolean(calendar && !calendar.lastError)}
                timeZone={timeZone}
                leads={leads.rows.map((l) => ({ id: l.id, title: l.title }))}
                defaults={{ meetingId: meeting.id, title: meeting.title, start: zonedParts(meeting.startsAt).local, duration: String(minutes), attendees: meeting.attendees, location: meeting.location, description: meeting.description, withMeet: meeting.withMeet, leadId: meeting.leadId }}
              />
            </div>
          </section>
          <section className="d3-section" aria-labelledby="cancel-title">
            <SectionHead id="cancel-title" title="Cancel the meeting" />
            <p className="meta">{meeting.googleEventId ? 'Removes it from Google Calendar and emails every guest a cancellation.' : 'Marks it cancelled in the panel.'}</p>
            <form action={cancelMeetingAction}>
              <input type="hidden" name="meetingId" value={meeting.id} />
              {meeting.leadId ? <input type="hidden" name="leadId" value={meeting.leadId} /> : null}
              <button type="submit" className="btn btn-danger">
                Cancel meeting
              </button>
            </form>
          </section>
        </>
      )}
    </div>
  )
}
