import type { Metadata } from 'next'
import Link from 'next/link'
import { Bell, CalendarDays, CreditCard, Globe, Mail, MailPlus, Users } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { CodeBlock } from '@/components/CopyButton'
import { PushSettings } from '@/components/push/PushSettings'
import { Avatar, EmptyState, Flag, SectionHead, type FlagTone } from '@/components/ui'
import { revokeInviteAction } from '@/lib/actions/invites'
import { disconnectCalendarAction } from '@/lib/actions/meetings'
import { addEnquiryRecipientAction, removeEnquiryRecipientAction, savePaymentSettingsAction } from '@/lib/actions/settings'
import { requireUser } from '@/lib/auth'
import { listUsers } from '@/lib/crm'
import { MIN_PASSWORD_LENGTH } from '@/lib/crypto'
import { formatDate, formatDateTime } from '@/lib/format'
import { mailMode } from '@/lib/enquiry-email'
import { getEnquiryRecipients, MAX_RECIPIENTS } from '@/lib/enquiry-notify'
import { calendarConfigured, calendarRedirectUri, getConnection } from '@/lib/google-calendar'
import { listInvites, type InviteStatus } from '@/lib/invites'
import { getPaymentSettings } from '@/lib/payment-settings'
import { listPushDevices } from '@/lib/push'
import { publicPushConfig } from '@/lib/push-config'
import { appUrl } from '@/lib/setup'
import { createUserAction, removeUserAction } from '../actions'
import { InviteForm } from './InviteForm'

export const metadata: Metadata = { title: 'Settings' }

const sections = [
  { key: 'team', label: 'Team', icon: Users },
  { key: 'invites', label: 'Invites', icon: MailPlus },
  { key: 'forms', label: 'Website forms', icon: Globe },
  { key: 'emails', label: 'Enquiry emails', icon: Mail },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'calendar', label: 'Google Calendar', icon: CalendarDays },
  { key: 'payments', label: 'Payments', icon: CreditCard },
] as const
type Section = (typeof sections)[number]['key']

const inviteFlag: Record<InviteStatus, { tone: FlagTone; label: string }> = {
  pending: { tone: 'amber', label: 'Waiting' },
  used: { tone: 'green', label: 'Joined' },
  expired: { tone: 'off', label: 'Expired' },
  revoked: { tone: 'off', label: 'Withdrawn' },
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Everyone can manage their own notifications and see who gets enquiry emails; the rest is for admins.
  const user = await requireUser()
  const isAdmin = user.role === 'admin'
  const visible = sections.filter((s) => isAdmin || s.key === 'notifications' || s.key === 'emails' || s.key === 'calendar' || s.key === 'payments')
  const sp = await searchParams
  const section: Section = visible.some((s) => s.key === sp.section) ? (sp.section as Section) : visible[0].key

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p>{isAdmin ? 'Who can sign in, how the two websites send their enquiries here, and who hears about them.' : 'Who hears about new enquiries, and notifications on your devices.'}</p>
        </div>
      </div>
      <div className="st">
        <nav className="st-nav" aria-label="Settings sections">
          {visible.map(({ key, label, icon: Icon }) => (
            <Link key={key} href={key === visible[0].key ? '/settings' : `/settings?section=${key}`} aria-current={section === key ? 'page' : undefined}>
              <Icon className="icon-sm" aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="st-body">
          {section === 'notifications' ? <Notifications userId={user.id} /> : section === 'calendar' ? <GoogleCalendar canEdit={isAdmin} status={typeof sp.calendar === 'string' ? sp.calendar : undefined} detail={typeof sp.detail === 'string' ? sp.detail : undefined} /> : section === 'emails' ? <EnquiryEmails canEdit={isAdmin} /> : section === 'payments' ? <Payments canEdit={isAdmin} /> : section === 'team' ? <Team adminId={user.id} /> : section === 'invites' ? <Invites /> : <Forms />}
        </div>
      </div>
    </div>
  )
}

async function Team({ adminId }: { adminId: string }) {
  const users = await listUsers()
  return (
    <>
      <section className="d3-section" aria-labelledby="team-title">
        <SectionHead id="team-title" title="Team members" meta={users.length} href="/settings?section=invites" linkLabel="Invite someone" />
        <div className="table-wrap">
          <table className="st-team">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col" className="hide-narrow">
                  Added
                </th>
                <th scope="col">
                  <span className="visually-hidden">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <span className="cell-person">
                      <Avatar name={user.name} size="sm" />
                      <span>
                        {user.name}
                        <span className="cell-sub">{user.email}</span>
                      </span>
                    </span>
                  </td>
                  <td>{user.role === 'admin' ? <Flag tone="blue">Admin</Flag> : <Flag>Staff</Flag>}</td>
                  <td className="hide-narrow nowrap num">{formatDate(user.createdAt)}</td>
                  <td className="num">
                    {user.id === adminId ? (
                      <span className="meta">You</span>
                    ) : (
                      <details className="disclosure">
                        <summary className="btn btn-ghost btn-tiny">Remove</summary>
                        <form action={removeUserAction}>
                          <input type="hidden" name="userId" value={user.id} />
                          <button type="submit" className="btn btn-danger btn-tiny" aria-label={`Confirm: remove ${user.name}`}>
                            Confirm
                          </button>
                        </form>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="d3-section" aria-labelledby="add-title">
        <SectionHead id="add-title" title="Add a member with a password" />
        <p className="meta">Prefer an invite: they choose their own password. Use this only when you will hand the password over in person.</p>
        <ActionForm action={createUserAction} submitLabel="Create account" pendingLabel="Creating" submitClassName="btn btn-quiet" className="st-form">
          <label className="field">
            <span>Name</span>
            <input className="input" name="name" required maxLength={100} autoComplete="off" />
          </label>
          <label className="field">
            <span>Email</span>
            <input className="input" name="email" type="email" required maxLength={200} autoComplete="off" />
          </label>
          <label className="field">
            <span>Role</span>
            <select className="select" name="role" defaultValue="staff">
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label className="field">
            <span>Temporary password</span>
            <input className="input" name="password" type="password" required minLength={MIN_PASSWORD_LENGTH} maxLength={200} autoComplete="new-password" />
            <span className="hint">At least {MIN_PASSWORD_LENGTH} characters.</span>
          </label>
        </ActionForm>
      </section>
    </>
  )
}

async function Invites() {
  const invites = await listInvites()
  return (
    <>
      <section className="d3-section" aria-labelledby="invite-title">
        <SectionHead id="invite-title" title="Invite a team member" />
        <p className="meta">Creates a one-time setup link that works for 72 hours. Send it privately; whoever opens it sets the password.</p>
        <InviteForm />
      </section>
      <section className="d3-section" aria-labelledby="invites-title">
        <SectionHead id="invites-title" title="Sent invites" meta={invites.length || undefined} />
        {invites.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Invitee</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="hide-narrow">
                    Expires
                  </th>
                  <th scope="col">
                    <span className="visually-hidden">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {invites.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      {inv.name}
                      <span className="cell-sub">
                        {inv.email}, {inv.role === 'admin' ? 'admin' : 'staff'}
                        {inv.createdByName ? `, sent by ${inv.createdByName}` : ''}
                      </span>
                    </td>
                    <td>
                      <Flag tone={inviteFlag[inv.status].tone}>{inviteFlag[inv.status].label}</Flag>
                    </td>
                    <td className="hide-narrow nowrap num">{formatDateTime(inv.expiresAt)}</td>
                    <td className="num">
                      {inv.status === 'pending' ? (
                        <form action={revokeInviteAction}>
                          <input type="hidden" name="inviteId" value={inv.id} />
                          <button type="submit" className="btn btn-ghost btn-tiny" aria-label={`Withdraw the invite for ${inv.email}`}>
                            Withdraw
                          </button>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={MailPlus} title="No invites yet" compact>
            Links you create appear here with their status, so you can withdraw one that was not used.
          </EmptyState>
        )}
      </section>
    </>
  )
}

function Forms() {
  const intakeUrl = `${appUrl()}/api/intake`
  const ready = (process.env.INTAKE_SECRET ?? '').length >= 16
  return (
    <section className="d3-section" aria-labelledby="forms-title">
      <SectionHead id="forms-title" title="Website forms" meta={ready ? <Flag tone="green">Intake on</Flag> : <Flag tone="amber">Needs INTAKE_SECRET</Flag>} />
      <p className="small muted">
        Both sites send every enquiry as JSON to <code>CONTACT_WEBHOOK_URL</code>. Point it at this panel and each submission becomes a contact, an organisation, a lead and an inbox item. Set it on the company site (<code>nextjs/</code>) and on the portfolio (<code>personalwebsite/</code>), then redeploy both.
      </p>
      <CodeBlock value={`CONTACT_WEBHOOK_URL=${intakeUrl}?key=<INTAKE_SECRET>`} label="Webhook address for both sites" />
      <p className="small muted">
        The key travels in the query string because the sites send no custom headers. URLs can end up in logs, so keep the address private and change <code>INTAKE_SECRET</code> if it leaks. A sender that can set headers should use <code>Authorization: Bearer &lt;INTAKE_SECRET&gt;</code> with the plain address.
      </p>
    </section>
  )
}

const calendarMessages: Record<string, { tone: 'ok' | 'error'; text: string }> = {
  connected: { tone: 'ok', text: 'Google Calendar is connected. New meetings go straight to it.' },
  cancelled: { tone: 'error', text: 'Google sign-in was cancelled, so nothing changed.' },
  failed: { tone: 'error', text: 'Google Calendar could not be connected.' },
  off: { tone: 'error', text: 'Google is not set up on the server yet.' },
  'admin-only': { tone: 'error', text: 'Only an admin can connect Google Calendar.' },
}

async function GoogleCalendar({ canEdit, status, detail }: { canEdit: boolean; status?: string; detail?: string }) {
  const configured = calendarConfigured()
  const conn = configured ? await getConnection() : null
  const message = status ? calendarMessages[status] : undefined
  return (
    <>
      <section className="d3-section" aria-labelledby="gcal-title">
        <SectionHead id="gcal-title" title="Google Calendar" meta={<Flag tone={conn ? (conn.lastError ? 'amber' : 'green') : 'off'}>{conn ? (conn.lastError ? 'Needs attention' : 'Connected') : configured ? 'Not connected' : 'Not set up'}</Flag>} />
        <p className="meta">Meetings you schedule in the panel (from the Calendar or a lead) are added to this Google Calendar with invitations to every guest and an optional Google Meet link. Events already in that calendar show in the panel, and moving or cancelling a meeting in Google updates it here.</p>
        {message ? (
          <p className={message.tone === 'ok' ? 'notice' : 'notice notice-error'} role={message.tone === 'ok' ? 'status' : 'alert'}>
            {message.text}
            {detail && message.tone === 'error' ? ` ${detail}` : ''}
          </p>
        ) : null}
        {!configured ? (
          <p className="notice">Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the server environment (the same Google client as Google sign-in), turn on the Google Calendar API in that Google Cloud project, and add <code>{calendarRedirectUri()}</code> as an authorised redirect URI. The README lists every step.</p>
        ) : conn ? (
          <>
            <dl className="st-facts">
              <div>
                <dt>Google account</dt>
                <dd>{conn.googleEmail}</dd>
              </div>
              <div>
                <dt>Calendar</dt>
                <dd>{conn.calendarId === 'primary' ? 'Main calendar' : conn.calendarId}</dd>
              </div>
              <div>
                <dt>Connected</dt>
                <dd>{formatDateTime(conn.connectedAt)}</dd>
              </div>
            </dl>
            {conn.lastError ? <p className="notice notice-error">{conn.lastError}</p> : null}
            {canEdit ? (
              <div className="st-actions">
                <a className="btn btn-quiet" href="/api/google-calendar/connect">
                  Reconnect
                </a>
                <form action={disconnectCalendarAction}>
                  <button type="submit" className="btn btn-ghost">
                    Disconnect
                  </button>
                </form>
              </div>
            ) : null}
          </>
        ) : canEdit ? (
          <div className="st-actions">
            <a className="btn btn-primary" href="/api/google-calendar/connect">
              Connect Google Calendar
            </a>
          </div>
        ) : (
          <p className="meta">Ask an admin to connect the team&apos;s Google Calendar.</p>
        )}
      </section>
    </>
  )
}

async function Notifications({ userId }: { userId: string }) {
  const devices = await listPushDevices(userId)
  const rows = devices.map((d) => ({ id: d.id, label: d.label, tail: d.tail, added: formatDate(d.createdAt), lastSeen: formatDateTime(d.lastSeenAt) }))
  return <PushSettings config={publicPushConfig()} devices={rows} />
}

const mailFlag = {
  live: { tone: 'green', label: 'Sending' },
  'test-sender': { tone: 'amber', label: 'Needs MAIL_FROM' },
  logging: { tone: 'amber', label: 'Outbox only' },
} as const

async function EnquiryEmails({ canEdit }: { canEdit: boolean }) {
  const recipients = await getEnquiryRecipients()
  const mode = mailMode()
  const fallback =
    recipients.source === 'owner'
      ? 'No addresses are saved, so enquiries go to OWNER_EMAIL from the server environment:'
      : 'No addresses are saved and OWNER_EMAIL is not set, so enquiries go to every admin:'
  return (
    <>
      <section className="d3-section" aria-labelledby="emails-title">
        <SectionHead id="emails-title" title="Enquiry emails" meta={<Flag tone={mailFlag[mode].tone}>{mailFlag[mode].label}</Flag>} />
        <p className="meta">Every new website enquiry (TarunSpeaks contact form, Tarun Makhija invite form and email sign-ups) is emailed to these addresses with all the submitted details and a link to the inbox. Replying answers the enquirer.</p>
        <p className="notice">
          {mode === 'live' ? (
            <>Email is live: messages go out through Resend from <code>{process.env.MAIL_FROM}</code>. Each one is also kept in the Outbox.</>
          ) : mode === 'test-sender' ? (
            <>RESEND_API_KEY is set but MAIL_FROM is not, so mail goes from Resend&apos;s test address, which only delivers to the Resend account owner. Set MAIL_FROM to an address on a verified domain.</>
          ) : (
            <>Email is not sending yet: without RESEND_API_KEY each message is only saved to the {canEdit ? <Link href="/website/outbox">Outbox</Link> : 'Outbox'}. Add RESEND_API_KEY and MAIL_FROM to the server environment to send for real.</>
          )}
        </p>
      </section>

      <section className="d3-section" aria-labelledby="recipients-title">
        <SectionHead id="recipients-title" title="Recipients" meta={recipients.effective.length || undefined} />
        {recipients.source !== 'settings' ? <p className="meta">{fallback}</p> : null}
        {recipients.effective.length ? (
          <ul className="st-recipients">
            {recipients.effective.map((email) => (
              <li key={email}>
                <span className="st-recipient">{email}</span>
                {canEdit && recipients.source === 'settings' ? (
                  <form action={removeEnquiryRecipientAction}>
                    <input type="hidden" name="email" value={email} />
                    <button type="submit" className="btn btn-ghost btn-tiny" aria-label={`Stop emailing ${email}`}>
                      Remove
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={Mail} title="Nobody receives enquiry emails" compact>
            There is no saved address, no OWNER_EMAIL and no admin account. {canEdit ? 'Add an address below.' : 'Ask an admin to add one.'}
          </EmptyState>
        )}
        <p className="small muted">
          {recipients.updatedAt ? `Last changed by ${recipients.updatedByName ?? 'a removed user'} on ${formatDateTime(recipients.updatedAt)}.` : 'Never changed here.'}
        </p>
      </section>

      {canEdit ? (
        <section className="d3-section" aria-labelledby="add-recipient-title">
          <SectionHead id="add-recipient-title" title="Add a recipient" />
          {recipients.source !== 'settings' ? <p className="meta">Once you add an address, only the saved list is used. Remove every saved address to go back to the default.</p> : null}
          {recipients.saved.length < MAX_RECIPIENTS ? (
            <ActionForm action={addEnquiryRecipientAction} submitLabel="Add" pendingLabel="Adding" submitClassName="btn btn-quiet" className="st-form">
              <label className="field wide">
                <span>Email</span>
                <input className="input" name="email" type="email" required maxLength={200} autoComplete="off" />
              </label>
            </ActionForm>
          ) : (
            <p className="meta">The list is full ({MAX_RECIPIENTS} addresses). Remove one first.</p>
          )}
        </section>
      ) : (
        <p className="meta">Only admins can change this list.</p>
      )}
    </>
  )
}

async function Payments({ canEdit }: { canEdit: boolean }) {
  const settings = await getPaymentSettings()
  return (
    <>
      <section className="d3-section" aria-labelledby="payments-title">
        <SectionHead id="payments-title" title="Razorpay" meta={settings.accountId ? <Flag tone="blue">Account saved</Flag> : <Flag>Not set</Flag>} />
        <p className="meta">Course payments on the TarunSpeaks website go through this Razorpay account. Each verified payment arrives in the Inbox and marks the buyer&apos;s lead won.</p>
        <p className="notice">
          Checkout keys are set on the website (<code>RAZORPAY_KEY_ID</code> / <code>RAZORPAY_KEY_SECRET</code>); live payments start once they are added. The key secret is never stored in the admin.
        </p>
        <dl className="st-facts">
          <div>
            <dt>Account ID</dt>
            <dd>{settings.accountId ? <code>{settings.accountId}</code> : 'Not set'}</dd>
          </div>
          <div>
            <dt>Merchant ID</dt>
            <dd>{settings.merchantId ? <code>{settings.merchantId}</code> : 'Not set'}</dd>
          </div>
        </dl>
        <p className="small muted">{settings.updatedAt ? `Last changed${settings.updatedByName ? ` by ${settings.updatedByName}` : ''} on ${formatDateTime(settings.updatedAt)}.` : 'Never changed here.'}</p>
        <p className="meta">
          Scholarship codes for the course are made and sent from <Link href="/coupons">Coupons</Link>.
        </p>
      </section>
      {canEdit ? (
        <section className="d3-section" aria-labelledby="payments-edit-title">
          <SectionHead id="payments-edit-title" title="Change account details" />
          <ActionForm action={savePaymentSettingsAction} submitLabel="Save" pendingLabel="Saving" submitClassName="btn btn-quiet" className="st-form" reset={false}>
            <label className="field wide">
              <span>Account ID</span>
              <input className="input" name="accountId" defaultValue={settings.accountId} placeholder="acc_..." maxLength={44} autoComplete="off" spellCheck={false} />
            </label>
            <label className="field wide">
              <span>Merchant ID</span>
              <input className="input" name="merchantId" defaultValue={settings.merchantId} maxLength={40} autoComplete="off" spellCheck={false} />
            </label>
          </ActionForm>
        </section>
      ) : (
        <p className="meta">Only admins can change these details.</p>
      )}
    </>
  )
}
