import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Clock } from 'lucide-react'
import { EmptyState, Flag } from '@/components/ui'
import { RestoreButton } from '@/components/cms/Actions'
import { docHref, isSiteSlug, safeDecode, siteInfo } from '@/components/cms/sites'
import { getDocument, history } from '@/lib/cms'
import { formatDateTime } from '@/lib/format'
import { Ago } from '@/lib/ui/time'

type Params = { params: Promise<{ site: string; key: string }> }

export const metadata: Metadata = { title: 'History' }

export default async function DocumentHistory({ params }: Params) {
  const { site, key: rawKey } = await params
  if (!isSiteSlug(site)) notFound()
  const key = safeDecode(rawKey)
  const [doc, versions] = await Promise.all([getDocument(site, key), history(site, key)])
  if (!doc) notFound()

  return (
    <div className="page cms-page">
      <div className="page-head">
        <div>
          <p className="cms-eyebrow">
            <Link href={`/website/${site}`}>{siteInfo[site].name}</Link> / <Link href={docHref(site, key)}>{doc.label}</Link>
          </p>
          <h1>History</h1>
          <p>Every published version of {doc.label}. Restoring an older version sends it for approval like any other change.</p>
        </div>
        <div className="actions">
          <Link className="btn btn-quiet" href={docHref(site, key)}>
            Back to the editor
          </Link>
        </div>
      </div>

      {versions.length ? (
        <ol className="cms-versions">
          {versions.map((v) => {
            const current = v.version === doc.version
            return (
              <li key={v.id} className="cms-version">
                <div className="cms-version-head">
                  <span className="cms-version-num num">v{v.version}</span>
                  <div className="cms-version-text">
                    <strong>{v.title ?? (v.version === 1 ? 'First version (seeded from the site)' : 'Published')}</strong>
                    <span className="meta">
                      <time dateTime={new Date(v.createdAt).toISOString()}>{formatDateTime(v.createdAt)}</time> (<Ago value={v.createdAt} className="" />)
                      {v.authorName ? `, by ${v.authorName}` : ''}
                    </span>
                  </div>
                  <span className="cms-version-end">{current ? <Flag tone="green">Live now</Flag> : <RestoreButton site={site} docKey={key} version={v.version} />}</span>
                </div>
                <details className="cms-version-value">
                  <summary>View this version</summary>
                  <pre className="code cms-json">{JSON.stringify(v.value, null, 2)}</pre>
                </details>
              </li>
            )
          })}
        </ol>
      ) : (
        <EmptyState icon={Clock} title="No versions recorded yet">
          Versions are recorded each time a change to this document is approved.
        </EmptyState>
      )}
    </div>
  )
}
