import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Clock } from 'lucide-react'
import { DocumentEditor } from '@/components/cms/DocumentEditor'
import { imageBaseFor, isSiteSlug, safeDecode, siteInfo } from '@/components/cms/sites'
import { getCurrentUser } from '@/lib/auth'
import { getDocument } from '@/lib/cms'
import { Ago } from '@/lib/ui/time'

type Params = { params: Promise<{ site: string; key: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { site, key } = await params
  if (!isSiteSlug(site)) return { title: 'Website' }
  const doc = await getDocument(site, safeDecode(key))
  return { title: doc ? `${doc.label}, ${siteInfo[site].name}` : 'Website' }
}

export default async function EditDocument({ params }: Params) {
  const { site, key: rawKey } = await params
  if (!isSiteSlug(site)) notFound()
  const key = safeDecode(rawKey)
  const [doc, user] = await Promise.all([getDocument(site, key), getCurrentUser()])
  if (!doc) notFound()

  return (
    <div className="page cms-page cms-editor-page">
      <div className="page-head">
        <div>
          <p className="cms-eyebrow">
            <Link href={`/website/${site}`}>{siteInfo[site].name}</Link> / {doc.group}
          </p>
          <h1>{doc.label}</h1>
          {doc.description ? <p>{doc.description}</p> : null}
          <p className="meta">
            Version {doc.version}, updated <Ago value={doc.updatedAt} />
            {doc.updatedByName ? ` by ${doc.updatedByName}` : ''}
            {doc.pendingChanges ? (
              <>
                {'. '}
                <Link href={`/website/changes?status=pending&site=${site}`}>{doc.pendingChanges === 1 ? '1 change' : `${doc.pendingChanges} changes`} waiting for approval</Link>
              </>
            ) : null}
          </p>
        </div>
        <div className="actions">
          <Link className="btn btn-quiet" href={`/website/${site}/${encodeURIComponent(key)}/history`}>
            <Clock className="icon-sm" aria-hidden="true" />
            History
          </Link>
        </div>
      </div>
      <DocumentEditor site={site} docKey={key} label={doc.label} version={doc.version} value={doc.value} imageBase={imageBaseFor(site)} isAdmin={user?.role === 'admin'} />
    </div>
  )
}
