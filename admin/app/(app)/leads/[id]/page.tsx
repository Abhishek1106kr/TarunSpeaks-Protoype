import type { Metadata } from 'next'
import Link from 'next/link'
import { Fragment } from 'react'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ChevronLeft, Video } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { SourceLabel, StageFlag, TypeTag, When } from '@/components/LeadTable'
import { MeetingForm } from '@/components/MeetingForm'
import { QuickStage } from '@/components/QuickStage'
import { TaskList } from '@/components/TaskList'
import { RunNowForm } from '@/components/BuiltinControls'
import { Avatar, SectionHead } from '@/components/ui'
import { builtinAvailable } from '@/lib/builtin/runner'
import { getLead } from '@/lib/crm'
import { getConnection } from '@/lib/google-calendar'
import { appTimeZone, listLeadMeetings, suggestedStart, zonedParts } from '@/lib/meetings'
import { formatDateTime } from '@/lib/format'
import { leadTasks } from '@/lib/ui/pipeline'
import { addNoteAction, createTaskAction } from '../../actions'
import { Timeline } from '../Timeline'
import s from '../pipeline.module.css'

export const metadata: Metadata = { title: 'Lead' }

// The details a form can carry, in reading order. Empty values are left out.
const detailLabels: [string, string][] = [
  ['request', 'Request'],
  ['format', 'Format'],
  ['when', 'Date and city'],
  ['teamSize', 'Team size'],
  ['timeline', 'Timeline'],
  ['course', 'Course'],
  ['batch', 'Batch'],
  ['amount', 'Amount paid'],
  ['scholarship', 'Scholarship'],
  ['couponCode', 'Scholarship code'],
  ['paymentId', 'Payment ID'],
  ['sourceLabel', 'Captured by'],
]

export default async function LeadPage({ params }: PageProps<'/leads/[id]'>) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const [lead, tasks, meetings, calendar] = await Promise.all([getLead(id), leadTasks(id), listLeadMeetings(id), getConnection()])
  if (!lead) notFound()
  const details = lead.details as Record<string, unknown>
  const contactName = lead.contact.name || lead.contact.email
  const openTasks = tasks.filter((task) => !task.done)
  const doneTasks = tasks.filter((task) => task.done)

  return (
    <div className={`page ${s.scope} ${s.page}`}>
      <div className={s.detail}>
        <div className={s.mainCol}>
          <header>
            <Link className={s.crumb} href="/leads">
              <ChevronLeft width={14} height={14} aria-hidden="true" />
              Leads
            </Link>
            <div className={s.head}>
              <div>
                <h1>{lead.title}</h1>
                <div className={s.headMeta}>
                  <StageFlag stage={lead.stage} />
                  <TypeTag source={lead.source} interest={lead.interest} />
                  {lead.organisation ? (
                    <Link className={s.personLink} href={`/organisations/${lead.organisation.id}`}>
                      {lead.organisation.name}
                    </Link>
                  ) : null}
                  <span className={s.muted}>
                    received <When value={lead.createdAt} />
                  </span>
                </div>
              </div>
            </div>
            <div className={`${s.headActions} ${s.headActionsRow}`}>
              <QuickStage leadId={lead.id} stage={lead.stage} />
            </div>
          </header>

          <section aria-labelledby="timeline-title">
            <SectionHead title="Timeline" id="timeline-title" meta="Newest first" />
            <ActionForm action={addNoteAction} submitLabel="Add note" pendingLabel="Adding" className={s.composer} submitClassName="btn btn-primary btn-tiny">
              <input type="hidden" name="leadId" value={lead.id} />
              <label>
                <span className="visually-hidden">Note</span>
                <textarea name="body" required maxLength={5000} placeholder="Call notes, what was agreed, what happens next." />
              </label>
            </ActionForm>
            <Timeline items={lead.timeline} empty="Nothing has happened on this lead yet." />
          </section>
        </div>

        <aside className={s.rail} aria-label="Lead details">
          <section aria-labelledby="details-title">
            <SectionHead title="Details" id="details-title" />
            <dl className={s.dl}>
              <dt>Contact</dt>
              <dd>
                <Link className={s.person} href={`/contacts/${lead.contact.id}`}>
                  <Avatar name={contactName} />
                  <span>
                    <span className={s.personName}>{lead.contact.name || 'Name not given'}</span>
                    {lead.contact.jobTitle ? <span className={s.sub}>{lead.contact.jobTitle}</span> : null}
                  </span>
                </Link>
              </dd>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${lead.contact.email}`}>{lead.contact.email}</a>
              </dd>
              {lead.contact.phone ? (
                <>
                  <dt>Phone</dt>
                  <dd>
                    <a href={`tel:${lead.contact.phone.replace(/[^\d+]/g, '')}`}>{lead.contact.phone}</a>
                  </dd>
                </>
              ) : null}
              <dt>Organisation</dt>
              <dd>{lead.organisation ? <Link href={`/organisations/${lead.organisation.id}`}>{lead.organisation.name}</Link> : <span className={s.muted}>None given</span>}</dd>
              <dt>Source</dt>
              <dd>
                <SourceLabel source={lead.source} />
              </dd>
              {lead.interest ? (
                <>
                  <dt>Interest</dt>
                  <dd>{lead.interest}</dd>
                </>
              ) : null}
              {detailLabels
                .filter(([key]) => typeof details[key] === 'string' && details[key])
                .map(([key, label]) => (
                  <Fragment key={key}>
                    <dt>{label}</dt>
                    <dd>{String(details[key])}</dd>
                  </Fragment>
                ))}
              <dt>Created</dt>
              <dd className={s.num}>{formatDateTime(lead.createdAt)}</dd>
            </dl>
          </section>

          <section aria-labelledby="meetings-title">
            <SectionHead title="Meetings" id="meetings-title" meta={meetings.filter((m) => m.status !== 'cancelled' && m.endsAt > new Date()).length ? 'Upcoming' : undefined} />
            {meetings.length ? (
              <ul className="lead-meetings">
                {meetings.map((m) => {
                  const p = zonedParts(m.startsAt)
                  return (
                    <li key={m.id} data-status={m.status}>
                      <Link href={`/calendar/meetings/${m.id}`}>{m.title}</Link>
                      <span className={s.sub}>
                        {new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${p.day}T00:00:00Z`))} at {p.time}
                        {m.status === 'cancelled' ? ', cancelled' : ''}
                      </span>
                      {m.meetLink && m.status !== 'cancelled' ? (
                        <a className="btn btn-quiet btn-tiny" href={m.meetLink} target="_blank" rel="noreferrer">
                          <Video className="icon-sm" aria-hidden="true" />
                          Join Meet
                        </a>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className={s.note}>No meetings with this lead yet.</p>
            )}
            <details className="disclosure">
              <summary className="btn btn-quiet btn-tiny">Schedule a meeting</summary>
              <MeetingForm
                connected={Boolean(calendar && !calendar.lastError)}
                timeZone={appTimeZone()}
                defaults={{ title: `Call with ${contactName}${lead.organisation ? `, ${lead.organisation.name}` : ''}`, attendees: [lead.contact.email], leadId: lead.id, start: suggestedStart(1) }}
              />
            </details>
          </section>

          <section aria-labelledby="tasks-title">
            <SectionHead title="Tasks" id="tasks-title" meta={openTasks.length ? `${openTasks.length} open` : undefined} />
            {tasks.length ? <TaskList tasks={[...openTasks, ...doneTasks]} showLead={false} /> : <p className={s.note}>No tasks on this lead yet.</p>}
            <ActionForm action={createTaskAction} submitLabel="Add task" pendingLabel="Adding" className={s.quickAdd} submitClassName="btn btn-quiet btn-tiny">
              <input type="hidden" name="leadId" value={lead.id} />
              <label className={s.grow}>
                <span className="visually-hidden">Task</span>
                <input className={s.control} name="title" required maxLength={300} placeholder="New task" />
              </label>
              <label>
                <span className="visually-hidden">Due date</span>
                <input className={s.control} type="date" name="dueDate" />
              </label>
            </ActionForm>
          </section>

          <section aria-labelledby="assist-title">
            <SectionHead title="AI assist" id="assist-title" />
            {builtinAvailable() ? (
              <div className={s.assist}>
                <p className={s.note}>Grounded in this lead and the knowledge base. Suggestions arrive in Approvals with their sources and a fact check.</p>
                <div className={s.assistItem}>
                  <h3>Suggest programmes and a proposal outline</h3>
                  <RunNowForm agentKey="matcher" needsLead leadId={lead.id} compact />
                </div>
                <div className={s.assistItem}>
                  <h3>Triage and next step</h3>
                  <RunNowForm agentKey="triage" needsLead leadId={lead.id} compact />
                </div>
                {lead.source === 'portfolio-invite' ? (
                  <div className={s.assistItem}>
                    <h3>Reply and session brief as Tarun</h3>
                    <RunNowForm agentKey="keynote" needsLead leadId={lead.id} compact />
                  </div>
                ) : null}
              </div>
            ) : (
              <p className={s.note}>
                The programme matcher, triage and keynote reply run here once an Anthropic API key is set. <Link href="/settings">Open settings</Link>
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
