import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Building2, ExternalLink, IndianRupee, Inbox as InboxIcon, Mail, Mic, PenLine, Phone, type LucideIcon } from 'lucide-react'
import { Avatar, EmptyState, Flag } from '@/components/ui'
import { RunNowForm } from '@/components/BuiltinControls'
import { markAllReadAction } from '@/lib/actions/inbox'
import { requireUser } from '@/lib/auth'
import { builtinAvailable, getBuiltinAgents } from '@/lib/builtin/runner'
import type { Source } from '@/db/schema'
import { formatDateTime } from '@/lib/format'
import { getInboxItem, listInbox, type InboxStatus } from '@/lib/inbox'
import { formatRupees } from '@/lib/intake'
import { stageLabel } from '@/lib/labels'
import { Ago } from '@/lib/ui/time'
import { ReadToggle } from './ReadToggle'

export const metadata: Metadata = { title: 'Inbox' }

const sourceMeta: Record<Source, { icon: LucideIcon; tag: string; label: string }> = {
  'company-enquiry': { icon: Building2, tag: 'Enquiry', label: 'Company site enquiry' },
  'portfolio-invite': { icon: Mic, tag: 'Speaking invite', label: 'Portfolio speaking invite' },
  'lead-email': { icon: Mail, tag: 'Sign-up', label: 'Email sign-up' },
  manual: { icon: PenLine, tag: 'Manual', label: 'Added by hand' },
  'course-payment': { icon: IndianRupee, tag: 'Payment', label: 'Course payment (Razorpay)' },
  'callback-request': { icon: Phone, tag: 'Call back', label: 'Course page: call-back request' },
}

// The company site sends option values for these; show them as words.
const teamSize: Record<string, string> = { 'under-25': 'Under 25 people', '25-100': '25 to 100 people', '100-500': '100 to 500 people', '500-plus': 'Over 500 people', 'not-sure': 'Not sure yet' }
const timeline: Record<string, string> = { 'this-month': 'Within a month', '1-3-months': 'In 1 to 3 months', later: 'Later this year', exploring: 'Exploring options' }

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function hrefFor(status: InboxStatus, item?: string) {
  const params = new URLSearchParams()
  if (status !== 'all') params.set('status', status)
  if (item) params.set('item', item)
  const qs = params.toString()
  return qs ? `/inbox?${qs}` : '/inbox'
}

export default async function InboxPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser()
  const sp = await searchParams
  const status: InboxStatus = sp.status === 'unread' ? 'unread' : 'all'
  const itemId = typeof sp.item === 'string' && uuid.test(sp.item) ? sp.item : null
  if (typeof sp.item === 'string' && !itemId) notFound()

  const [{ items, total }, unread, item, agents] = await Promise.all([
    listInbox({ status, limit: 100 }),
    listInbox({ status: 'unread', limit: 1 }).then((r) => r.total),
    itemId ? getInboxItem(itemId) : Promise.resolve(null),
    getBuiltinAgents(),
  ])
  if (itemId && !item) notFound()
  const triage = agents.find((a) => a.key === 'triage')
  const available = builtinAvailable()

  const payload = (item?.payload ?? {}) as Record<string, unknown>
  const details = item
    ? ([
        ['Request', str(payload.requestLabel) ?? str(payload.request)],
        ['Interest', str(payload.interestLabel) ?? str(payload.interest)],
        ['Team size', str(payload.teamSize) ? (teamSize[String(payload.teamSize)] ?? str(payload.teamSize)) : null],
        ['Timeline', str(payload.timeline) ? (timeline[String(payload.timeline)] ?? str(payload.timeline)) : null],
        ['Format', str(payload.format)],
        ['Date and place', str(payload.when)],
        ['Course', str(payload.course)],
        ['Batch', str(payload.batch)],
        ['Amount paid', typeof payload.amount === 'number' ? formatRupees(payload.amount) : null],
        ['Scholarship', typeof payload.scholarshipOff === 'number' && payload.scholarshipOff > 0 ? `${formatRupees(payload.scholarshipOff)} off` : null],
        ['Scholarship code', str(payload.couponCode)],
        ['Payment ID', str(payload.paymentId)],
        ['Order ID', str(payload.orderId)],
      ].filter(([, v]) => v) as [string, string][])
    : []
  const message = item ? (str(payload.message) ?? item.body) : ''

  return (
    <div className="page ix-page">
      <div className="page-head">
        <div>
          <h1>Inbox</h1>
          <p>Every submission from the company site and the portfolio, newest first. Each one is already a lead.</p>
        </div>
      </div>

      <div className="ix" data-has-item={item ? 'true' : 'false'}>
        <section className="ix-list" aria-labelledby="ix-list-title">
          <div className="ix-list-head">
            <h2 id="ix-list-title" className="visually-hidden">
              Messages
            </h2>
            <nav className="segmented" aria-label="Filter messages">
              <Link href={hrefFor('all', itemId ?? undefined)} aria-current={status === 'all' ? 'page' : undefined}>
                All <span className="num muted">{status === 'all' ? total : ''}</span>
              </Link>
              <Link href={hrefFor('unread', itemId ?? undefined)} aria-current={status === 'unread' ? 'page' : undefined}>
                Unread <span className="num muted">{unread}</span>
              </Link>
            </nav>
            {unread ? (
              <form action={markAllReadAction}>
                <button type="submit" className="btn btn-quiet btn-tiny">
                  Mark all read
                </button>
              </form>
            ) : null}
          </div>
          {items.length ? (
            <ul className="ix-items">
              {items.map((row) => {
                const meta = sourceMeta[row.source]
                const Icon = meta.icon
                const who = row.contactName || row.contactEmail || 'Unknown sender'
                return (
                  <li key={row.id}>
                    <Link className="ix-item" href={hrefFor(status, row.id)} aria-current={row.id === itemId ? 'true' : undefined} data-unread={row.readAt ? 'false' : 'true'}>
                      <Icon className="icon-sm ix-source" aria-label={meta.label} role="img" />
                      <span className="ix-item-main">
                        <span className="ix-item-top">
                          <span className="ix-who">{who}</span>
                          <Ago value={row.createdAt} className="num ix-time" />
                        </span>
                        <span className="ix-subject">
                          {row.readAt ? null : <span className="visually-hidden">Unread: </span>}
                          {row.subject}
                        </span>
                        <span className="ix-preview">{row.preview.length > 90 ? `${row.preview.slice(0, 90).trimEnd()}…` : row.preview}</span>
                        <span className="ix-tags">
                          <Flag>{meta.tag}</Flag>
                          {row.organisationName ? <span className="ix-org">{row.organisationName}</span> : null}
                        </span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="ix-empty">
              <EmptyState icon={InboxIcon} title={status === 'unread' ? 'Nothing unread' : 'No messages yet'}>
                {status === 'unread' ? 'Every submission has been read.' : 'Submissions from the website forms arrive here once intake is connected in Settings.'}
              </EmptyState>
            </div>
          )}
        </section>

        <section className="ix-detail" aria-label="Message">
          {item ? (
            <article className="ix-message">
              <Link className="ix-back" href={hrefFor(status)}>
                <ArrowLeft className="icon-sm" aria-hidden="true" />
                Back to messages
              </Link>
              <header className="ix-message-head">
                <div className="ix-message-title">
                  <Flag>{sourceMeta[item.source].tag}</Flag>
                  <h2>{item.subject}</h2>
                  <p className="meta">
                    {sourceMeta[item.source].label}, received <time dateTime={new Date(item.createdAt).toISOString()}>{formatDateTime(item.createdAt)}</time>
                    {item.readAt && item.readByName ? `. Read by ${item.readByName}` : ''}
                  </p>
                </div>
                <div className="ix-actions">
                  {item.lead ? (
                    <Link className="btn btn-primary btn-tiny" href={`/leads/${item.lead.id}`}>
                      <ExternalLink className="icon-sm" aria-hidden="true" />
                      Open lead
                    </Link>
                  ) : null}
                  <ReadToggle id={item.id} read={Boolean(item.readAt)} autoMark />
                </div>
              </header>

              <div className="ix-from">
                <Avatar name={item.contact?.name || item.contact?.email || '?'} />
                <div className="ix-from-text">
                  <strong>{item.contact?.name || 'No name given'}</strong>
                  <span className="meta">
                    {[item.contact?.jobTitle, item.organisation?.name].filter(Boolean).join(', ') || 'No organisation given'}
                  </span>
                </div>
              </div>

              <dl className="ix-contact">
                {item.contact?.email && !item.contact.email.endsWith("@callback.invalid") ? (
                  <div>
                    <dt>Email</dt>
                    <dd>
                      <a href={`mailto:${item.contact.email}`}>{item.contact.email}</a>
                    </dd>
                  </div>
                ) : null}
                {item.contact?.phone ? (
                  <div>
                    <dt>Phone</dt>
                    <dd>
                      <a href={`tel:${item.contact.phone.replace(/\s+/g, '')}`}>{item.contact.phone}</a>
                    </dd>
                  </div>
                ) : null}
                {item.organisation ? (
                  <div>
                    <dt>Organisation</dt>
                    <dd>
                      <Link href={`/organisations/${item.organisation.id}`}>{item.organisation.name}</Link>
                    </dd>
                  </div>
                ) : null}
                {item.lead ? (
                  <div>
                    <dt>Lead</dt>
                    <dd>
                      {item.lead.title}, {stageLabel(item.lead.stage)}
                    </dd>
                  </div>
                ) : null}
                {details.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="ix-body">{message}</div>

              {item.lead && triage ? (
                <div className="ix-triage">
                  <Avatar name="Triage" bot label="Enquiry triage agent" />
                  <p className="meta">
                    {available ? 'Enquiry triage can classify this message, score its fit and suggest the next step.' : 'Enquiry triage runs here once ANTHROPIC_API_KEY is set. Until then it does nothing.'}
                  </p>
                  <RunNowForm agentKey="triage" needsLead leadId={item.lead.id} compact unavailable={!available ? 'Needs ANTHROPIC_API_KEY' : !triage.row.enabled ? 'Switched off' : null} />
                </div>
              ) : null}
            </article>
          ) : (
            <div className="ix-placeholder">
              <EmptyState icon={InboxIcon} title={items.length ? 'Choose a message' : 'Nothing to read'}>
                {items.length ? 'Pick a message on the left to read it in full, with the sender and the lead it created.' : 'New submissions appear on the left.'}
              </EmptyState>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
