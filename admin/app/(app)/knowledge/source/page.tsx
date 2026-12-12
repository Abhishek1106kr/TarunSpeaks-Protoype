import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { formatDateTime, plural } from '@/lib/format'
import { getKnowledgeDocument, repoLink } from '@/lib/knowledge'

export const metadata: Metadata = { title: 'Knowledge source' }

export default async function KnowledgeSourcePage({ searchParams }: PageProps<'/knowledge/source'>) {
  const { path } = await searchParams
  if (typeof path !== 'string' || path.length > 300) notFound()
  const doc = await getKnowledgeDocument(path)
  if (!doc) notFound()
  const external = repoLink(doc.sourcePath)
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="crumbs">
            <Link href="/knowledge">Knowledge</Link>
          </p>
          <h1>{doc.title}</h1>
          <p>
            <code>{doc.sourcePath}</code>, {plural(doc.chunkCount, 'chunk')}, indexed {formatDateTime(doc.indexedAt)}
          </p>
        </div>
        {external ? (
          <a className="btn" href={external} rel="noreferrer" target="_blank">
            View on GitHub
          </a>
        ) : null}
      </div>
      <section className="panel" aria-label="Indexed text">
        <ol className="hits">
          {doc.chunks.map((chunk) => (
            <li key={chunk.id} id={`chunk-${chunk.chunkIndex}`}>
              <h2 className="small">{chunk.title}</h2>
              <p className="snippet">{chunk.content}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
