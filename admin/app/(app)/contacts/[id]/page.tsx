import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ChevronLeft, TicketPercent } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { LeadTable } from '@/components/LeadTable'
import { Avatar, ButtonLink, SectionHead } from '@/components/ui'
import { getContact, listLeads } from '@/lib/crm'
import { formatDate, plural } from '@/lib/format'
import { contactTimeline } from '@/lib/ui/pipeline'
import { updateContactAction } from '../../actions'
import { Timeline } from '../../leads/Timeline'
import s from '../../leads/pipeline.module.css'

export const metadata: Metadata = { title: 'Person' }

export default async function ContactPage({ params }: PageProps<'/contacts/[id]'>) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const contact = await getContact(id)
  if (!contact) notFound()
  const [{ rows }, timeline] = await Promise.all([listLeads({ contactId: id, limit: 100 }), contactTimeline(id)])
  const name = contact.name || contact.email
  return (
    <div className={`page ${s.scope} ${s.page}`}>
      <header>
        <Link className={s.crumb} href="/contacts">
          <ChevronLeft width={14} height={14} aria-hidden="true" />
          People
        </Link>
        <div className={s.recordHead}>
          <Avatar name={name} size="lg" />
          <div>
            <h1>{name}</h1>
            <p className={s.headSub}>
              {contact.jobTitle ? `${contact.jobTitle}${contact.organisationId ? ' at ' : ''}` : contact.organisationId ? 'At ' : ''}
              {contact.organisationId ? <Link href={`/organisations/${contact.organisationId}`}>{contact.organisationName}</Link> : null}
              {contact.jobTitle || contact.organisationId ? ', ' : ''}added {formatDate(contact.createdAt)}
            </p>
          </div>
        </div>
      </header>
      <div className={s.split}>
        <div className={s.mainCol}>
          <section aria-labelledby="leads-title">
            <SectionHead title="Leads" id="leads-title" meta={plural(rows.length, 'lead')} />
            {rows.length ? <LeadTable rows={rows} compact /> : <p className={s.note}>No leads for this person.</p>}
          </section>
          <section aria-labelledby="activity-title">
            <SectionHead title="Activity" id="activity-title" meta="Newest first" />
            <Timeline items={timeline} showLead empty="Nothing recorded for this person yet." />
          </section>
        </div>
        <aside className={s.rail} aria-label="Contact details">
          <section aria-labelledby="edit-title">
            <SectionHead title="Details" id="edit-title" action={<ButtonLink href={`/coupons?to=${contact.id}`} tiny icon={<TicketPercent size={14} aria-hidden="true" />}>Give a code</ButtonLink>} />
            <dl className={s.dl}>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${contact.email}`}>{contact.email}</a>
              </dd>
              {contact.phone ? (
                <>
                  <dt>Phone</dt>
                  <dd>
                    <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</a>
                  </dd>
                </>
              ) : null}
            </dl>
            <ActionForm action={updateContactAction} submitLabel="Save details" reset={false} className={s.editForm} submitClassName="btn btn-quiet btn-tiny">
              <input type="hidden" name="contactId" value={contact.id} />
              <label>
                <span>Name</span>
                <input className={s.control} name="name" defaultValue={contact.name} maxLength={150} />
              </label>
              <label>
                <span>Role</span>
                <input className={s.control} name="jobTitle" defaultValue={contact.jobTitle ?? ''} maxLength={150} />
              </label>
              <label>
                <span>Phone</span>
                <input className={s.control} name="phone" type="tel" defaultValue={contact.phone ?? ''} maxLength={40} />
              </label>
              <p className={s.note}>The email is this person&apos;s identity and cannot be changed here.</p>
            </ActionForm>
          </section>
        </aside>
      </div>
    </div>
  )
}
