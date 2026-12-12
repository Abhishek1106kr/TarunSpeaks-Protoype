import type { Metadata } from 'next'
import Link from 'next/link'
import { Building2, SearchX } from 'lucide-react'
import { When } from '@/components/LeadTable'
import { Avatar, ButtonLink, EmptyState } from '@/components/ui'
import { listOrganisations } from '@/lib/crm'
import { plural } from '@/lib/format'
import { openLeadCounts } from '@/lib/ui/pipeline'
import { FilterBar } from '../leads/FilterBar'
import s from '../leads/pipeline.module.css'

export const metadata: Metadata = { title: 'Organisations' }

export default async function OrganisationsPage({ searchParams }: PageProps<'/organisations'>) {
  const { q } = await searchParams
  const query = typeof q === 'string' ? q.slice(0, 200) : ''
  const organisations = await listOrganisations(query)
  const open = await openLeadCounts('organisation', organisations.map((o) => o.id))
  return (
    <div className={`page ${s.scope} ${s.page}`}>
      <div className={s.head}>
        <div>
          <h1>Organisations</h1>
          <p className={s.headSub}>{plural(organisations.length, 'organisation')}. Names that differ only in case or spacing count as one.</p>
        </div>
      </div>
      <div className={s.toolbar}>
        <span />
        <div className={s.filters}>
          <FilterBar label="Search organisations" placeholder="Organisation name" q={query} hidden={{}} />
          {query ? (
            <Link className={s.clear} href="/organisations">
              Clear
            </Link>
          ) : null}
        </div>
      </div>
      {organisations.length ? (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th scope="col">Organisation</th>
                <th scope="col" className={s.end}>
                  People
                </th>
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
              {organisations.map((org) => (
                <tr key={org.id}>
                  <td className={s.titleCell}>
                    <span className={s.person}>
                      <Avatar name={org.name} className={s.logo} />
                      <Link className={s.rowLink} href={`/organisations/${org.id}`}>
                        {org.name}
                      </Link>
                    </span>
                  </td>
                  <td className={`${s.end} ${s.num}`}>{org.contactCount}</td>
                  <td className={`${s.end} ${s.num}`}>{org.leadCount}</td>
                  <td className={`${s.hideNarrow} ${s.end} ${s.num}`}>{open.get(org.id) ?? 0}</td>
                  <td className={`${s.hideNarrow} ${s.end}`}>
                    <When value={org.createdAt} className={s.when} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : query ? (
        <EmptyState icon={SearchX} title="No organisations match that search" action={<ButtonLink href="/organisations">Clear search</ButtonLink>}>
          Try a shorter part of the name.
        </EmptyState>
      ) : (
        <EmptyState icon={Building2} title="No organisations yet">
          They are added from the organisation field on website enquiries and on leads added by hand.
        </EmptyState>
      )}
    </div>
  )
}
