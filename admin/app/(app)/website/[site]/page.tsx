import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExternalLink, FileText } from 'lucide-react'
import { EmptyState } from '@/components/ui'
import { DocumentList, type DocRow } from '@/components/cms/DocumentList'
import { isSiteSlug, siteInfo } from '@/components/cms/sites'
import { listDocuments } from '@/lib/cms'
import { timeAgo } from '@/lib/format'

export async function generateMetadata({ params }: { params: Promise<{ site: string }> }): Promise<Metadata> {
  const { site } = await params
  return { title: isSiteSlug(site) ? `${siteInfo[site].name} content` : 'Website' }
}

export default async function SiteDocuments({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await params
  if (!isSiteSlug(site)) notFound()
  const info = siteInfo[site]
  const docs = await listDocuments(site)
  const rows: DocRow[] = docs.map((d) => ({
    key: d.key,
    label: d.label,
    group: d.group,
    description: d.description,
    version: d.version,
    updatedAt: new Date(d.updatedAt).toISOString(),
    updatedAgo: timeAgo(d.updatedAt),
    updatedByName: d.updatedByName,
    pendingChanges: d.pendingChanges,
  }))
  const pending = docs.reduce((n, d) => n + d.pendingChanges, 0)

  return (
    <div className="page cms-page">
      <div className="page-head">
        <div>
          <h1>{info.name} content</h1>
          <p>
            {info.role},{' '}
            <a href={info.url} target="_blank" rel="noreferrer">
              {info.domain}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
            . Open a document to edit it. Your edits are sent together as one change for approval.
          </p>
        </div>
        <div className="actions">
          {pending ? (
            <Link className="btn btn-quiet" href={`/website/changes?status=pending&site=${site}`}>
              {pending === 1 ? '1 change waiting' : `${pending} changes waiting`}
            </Link>
          ) : null}
          <a className="btn btn-quiet" href={info.url} target="_blank" rel="noreferrer">
            <ExternalLink className="icon-sm" aria-hidden="true" />
            View site
          </a>
        </div>
      </div>
      {rows.length ? (
        <DocumentList site={site} docs={rows} />
      ) : (
        <EmptyState icon={FileText} title={`No ${info.name} documents yet`}>
          The documents come from the site&apos;s <code>cms/defaults.json</code>. Run <code>npm run cms:seed</code> in the admin folder to load them, then reload this page.
        </EmptyState>
      )}
    </div>
  )
}
