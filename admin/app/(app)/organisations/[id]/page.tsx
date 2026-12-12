import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ChevronLeft } from 'lucide-react'
import { LeadTable } from '@/components/LeadTable'
import { Avatar, SectionHead } from '@/components/ui'
import { getOrganisation, listLeads } from '@/lib/crm'
import { formatDate, plural } from '@/lib/format'
import { organisationTimeline } from '@/lib/ui/pipeline'
import { Timeline } from '../../leads/Timeline'
import s from '../../leads/pipeline.module.css'

export const metadata: Metadata = { title: 'Organisation' }

export default async function OrganisationPage({ params }: PageProps<'/organisations/[id]'>) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const org = await getOrganisation(id)
  if (!org) notFound()
  const [{ rows }, timeline] = await Promise.all([listLeads({ organisationId: id, limit: 100 }), organisationTimeline(id)])
  return (
    <div className={`page ${s.scope} ${s.page}`}>
      <header>
        <Link className={s.crumb} href="/organisations">
          <ChevronLeft width={14} height={14} aria-hidden="true" />
          Organisations
        </Link>
        <div className={s.recordHead}>
          <Avatar name={org.name} size="lg" className={s.logo} />
          <div>
            <h1>{org.name}</h1>
            <p className={s.headSub}>
              {plural(org.people.length, 'person', 'people')}, {plural(rows.length, 'lead')}, added {formatDate(org.createdAt)}
            </p>
          </div>
        </div>
      </header>
      <div className={s.split}>
        <div className={s.mainCol}>
          <section aria-labelledby="leads-title">
            <SectionHead title="Leads" id="leads-title" meta={plural(rows.length, 'lead')} />
            {rows.length ? <LeadTable rows={rows} compact /> : <p className={s.note}>No leads for this organisation.</p>}
          </section>
          <section aria-labelledby="activity-title">
            <SectionHead title="Activity" id="activity-title" meta="Newest first" />
            <Timeline items={timeline} showLead empty="Nothing recorded on this organisation's leads yet." />
          </section>
        </div>
        <aside className={s.rail} aria-label="People">
          <section aria-labelledby="people-title">
            <SectionHead title="People" id="people-title" meta={org.people.length || undefined} />
            {org.people.length ? (
              <ul className={s.taskList}>
                {org.people.map((person) => (
                  <li key={person.id} className={s.taskItem}>
                    <Link className={`${s.person} ${s.personLink}`} href={`/contacts/${person.id}`}>
                      <Avatar name={person.name || person.email} />
                      <span>
                        <span className={s.personName}>{person.name || person.email}</span>
                        <span className={s.sub}>{person.jobTitle ? `${person.jobTitle}, ${person.email}` : person.email}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={s.note}>No people linked.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
