import type { Metadata } from 'next'
import Link from 'next/link'
import { GitCompareArrows } from 'lucide-react'
import { EmptyState, Flag, type FlagTone } from '@/components/ui'
import { DecideButtons } from '@/components/cms/Actions'
import { DiffList, toDiffRows } from '@/components/cms/DiffList'
import { isSiteSlug, siteInfo, type SiteSlug } from '@/components/cms/sites'
import { getCurrentUser } from '@/lib/auth'
import { getChange, listChanges, listDocuments } from '@/lib/cms'
import type { ChangeStatus } from '@/lib/cms/types'
import { Ago } from '@/lib/ui/time'

export const metadata: Metadata = { title: 'Website changes' }

const statusLabel: Record<ChangeStatus, string> = { pending: 'Waiting', approved: 'Approved', rejected: 'Rejected', superseded: 'Out of date', failed: 'Failed' }
const statusTone: Record<ChangeStatus, FlagTone> = { pending: 'amber', approved: 'green', rejected: 'off', superseded: 'off', failed: 'red' }
const filters: { value: ChangeStatus | 'all'; label: string }[] = [
  { value: 'pending', label: 'Waiting' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
]

export default async function ChangesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const status = (typeof sp.status === 'string' && filters.some((f) => f.value === sp.status) ? sp.status : 'pending') as ChangeStatus | 'all'
  const site = typeof sp.site === 'string' && isSiteSlug(sp.site) ? sp.site : undefined
  const user = await getCurrentUser()
  const isAdmin = user?.role === 'admin'

  const [changes, brandDocs, portfolioDocs] = await Promise.all([listChanges({ site, status: status === 'all' ? undefined : status, limit: 50 }), listDocuments('brand'), listDocuments('portfolio')])
  const labels: Record<SiteSlug, Record<string, string>> = {
    brand: Object.fromEntries(brandDocs.map((d) => [d.key, d.label])),
    portfolio: Object.fromEntries(portfolioDocs.map((d) => [d.key, d.label])),
  }
  const details = await Promise.all(changes.map((c) => getChange(c.id)))
  const query = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    const merged = { status, site, ...next }
    if (merged.status && merged.status !== 'pending') p.set('status', merged.status)
    if (merged.site) p.set('site', merged.site)
    const s = p.toString()
    return s ? `/website/changes?${s}` : '/website/changes'
  }

  return (
    <div className="page cms-page">
      <div className="page-head">
        <div>
          <h1>Website changes</h1>
          <p>Proposed edits to the two sites. A change goes live only when an approver approves it, here or from the email.</p>
        </div>
      </div>
      <div className="cms-filters">
        <nav className="segmented" aria-label="Filter by status">
          {filters.map((f) => (
            <Link key={f.value} href={query({ status: f.value })} aria-current={status === f.value ? 'page' : undefined}>
              {f.label}
            </Link>
          ))}
        </nav>
        <nav className="segmented" aria-label="Filter by site">
          <Link href={query({ site: undefined })} aria-current={!site ? 'page' : undefined}>
            Both sites
          </Link>
          {(['brand', 'portfolio'] as const).map((s) => (
            <Link key={s} href={query({ site: s })} aria-current={site === s ? 'page' : undefined}>
              {siteInfo[s].name}
            </Link>
          ))}
        </nav>
      </div>

      {changes.length ? (
        <ul className="cms-changes">
          {changes.map((c, i) => {
            const d = details[i]
            const cSite = c.site as SiteSlug
            const failedPublish = c.publishResult !== null && /fail|error/i.test(c.publishResult)
            return (
              <li key={c.id} id={`change-${c.id}`} className="cms-change">
                <div className="cms-change-main">
                  <div className="cms-change-head">
                    <Flag tone={statusTone[c.status as ChangeStatus] ?? 'off'}>{statusLabel[c.status as ChangeStatus] ?? c.status}</Flag>
                    <h2 className="cms-change-title">{c.title}</h2>
                  </div>
                  <p className="meta">
                    {siteInfo[cSite]?.name ?? c.site}, {c.diffCount === 1 ? '1 change' : `${c.diffCount} changes`} in {c.keys.map((k) => labels[cSite]?.[k] ?? k).join(', ')}. Proposed by {c.authorName ?? 'unknown'} <Ago value={c.createdAt} />
                    {c.decidedAt ? (
                      <>
                        . {statusLabel[c.status as ChangeStatus]}
                        {c.decidedByName ? ` by ${c.decidedByName}` : ''}
                        {c.decidedVia === 'email' ? ' from the email' : ''} <Ago value={c.decidedAt} />
                      </>
                    ) : null}
                  </p>
                  {c.note ? <p className="cms-change-note">{c.note}</p> : null}
                  {d?.stale && c.status === 'pending' ? (
                    <p className="notice cms-notice">One of these documents was published again after this change was proposed. Approving it marks it out of date; propose it again from the editor.</p>
                  ) : null}
                  {c.publishResult ? (
                    <p className="cms-publish-result">
                      <Flag tone={failedPublish ? 'red' : 'green'}>{failedPublish ? 'Publish failed' : 'Published'}</Flag>
                      <span>{c.publishResult}</span>
                    </p>
                  ) : null}
                  <details className="cms-change-diff" open={c.status === 'pending' && changes.length <= 3}>
                    <summary>
                      Show the {c.diffCount === 1 ? 'change' : `${c.diffCount} changes`}
                    </summary>
                    {d ? <DiffList rows={toDiffRows(d.diff, labels[cSite])} /> : <p className="meta">The details of this change could not be loaded.</p>}
                  </details>
                </div>
                {c.status === 'pending' && isAdmin ? (
                  <div className="cms-change-side">
                    <DecideButtons changeId={c.id} />
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState icon={GitCompareArrows} title={status === 'pending' ? 'Nothing waiting for approval' : 'No changes here'}>
          {status === 'pending' ? 'When someone proposes edits from a site editor, the change appears here until it is approved or rejected.' : 'Try another filter.'}
        </EmptyState>
      )}
      {!isAdmin && changes.some((c) => c.status === 'pending') ? <p className="meta">Only admins and the owner can approve. They get an email for each change.</p> : null}
    </div>
  )
}
