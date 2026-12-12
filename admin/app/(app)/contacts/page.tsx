import type { Metadata } from 'next'
import Link from 'next/link'
import { SearchX, Users } from 'lucide-react'
import { When } from '@/components/LeadTable'
import { Avatar, ButtonLink, EmptyState } from '@/components/ui'
import { listContacts } from '@/lib/crm'
import { plural } from '@/lib/format'
import { openLeadCounts } from '@/lib/ui/pipeline'
import { FilterBar } from '../leads/FilterBar'
import s from '../leads/pipeline.module.css'

export const metadata: Metadata = { title: 'People' }

export default async function ContactsPage({ searchParams }: PageProps<'/contacts'>) {
  const { q } = await searchParams
  const query = typeof q === 'string' ? q.slice(0, 200) : ''
  const contacts = await listContacts(query)
  const open = await openLeadCounts('contact', contacts.map((c) => c.id))
  return (
    <div className={`page ${s.scope} ${s.page}`}>
      <div className={s.head}>
        <div>
          <h1>People</h1>
          <p className={s.headSub}>{plural(contacts.length, 'person', 'people')}. One record per email address; a second enquiry from the same person joins their record.</p>
        </div>
      </div>
      <div className={s.toolbar}>
        <span />
        <div className={s.filters}>
          <FilterBar label="Search people" placeholder="Name, email or organisation" q={query} hidden={{}} />
          {query ? (
            <Link className={s.clear} href="/contacts">
              Clear
            </Link>
          ) : null}
        </div>
      </div>
      {contacts.length ? (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Organisation</th>
                <th scope="col" className={s.end}>
                  Leads
                </th>
                <th scope="col" className={`${s.hideNarrow} ${s.end}`}>
                  Open
                </th>
                <th scope="col" className={`${s.hideNarrow} ${s.end}`}>
                  Added
                </th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((contact) => (
                <tr key={contact.id}>
                  <td className={s.titleCell}>
                    <span className={s.person}>
                      <Avatar name={contact.name || contact.email} />
                      <span>
                        <Link className={s.rowLink} href={`/contacts/${contact.id}`}>
                          {contact.name || contact.email}
                        </Link>
                        <span className={s.sub}>{contact.jobTitle ? `${contact.jobTitle}, ${contact.email}` : contact.email}</span>
                      </span>
                    </span>
                  </td>
                  <td>
                    {contact.organisationId ? (
                      <Link className={`${s.above} ${s.personLink} ${s.person}`} href={`/organisations/${contact.organisationId}`}>
                        <Avatar name={contact.organisationName ?? ''} size="sm" className={s.logo} />
                        <span>{contact.organisationName}</span>
                      </Link>
                    ) : (
                      <span className={s.muted}>None given</span>
                    )}
                  </td>
                  <td className={`${s.end} ${s.num}`}>{contact.leadCount}</td>
                  <td className={`${s.hideNarrow} ${s.end} ${s.num}`}>{open.get(contact.id) ?? 0}</td>
                  <td className={`${s.hideNarrow} ${s.end}`}>
                    <When value={contact.createdAt} className={s.when} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : query ? (
        <EmptyState icon={SearchX} title="No people match that search" action={<ButtonLink href="/contacts">Clear search</ButtonLink>}>
          Try part of a name, an email domain or an organisation.
        </EmptyState>
      ) : (
        <EmptyState icon={Users} title="No people yet">
          People are added from website enquiries and from leads added by hand.
        </EmptyState>
      )}
    </div>
  )
}
