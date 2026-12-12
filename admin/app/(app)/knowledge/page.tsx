import type { Metadata } from 'next'
import Link from 'next/link'
import { BookOpen, FileText, Search } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { EmptyState, Flag, SectionHead } from '@/components/ui'
import { getCurrentUser } from '@/lib/auth'
import { formatDateTime, plural } from '@/lib/format'
import { knowledgeStatus, repoLink, searchKnowledge, type SearchHit } from '@/lib/knowledge'
import { reindexAction } from '../actions'

export const metadata: Metadata = { title: 'Knowledge' }

const sourceHref = (path: string) => `/knowledge/source?path=${encodeURIComponent(path)}`

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { q } = await searchParams
  const query = typeof q === 'string' ? q.trim().slice(0, 300) : ''
  const [status, user] = await Promise.all([knowledgeStatus(), getCurrentUser()])
  let hits: SearchHit[] = []
  let searchError = ''
  if (query && status.chunks) {
    try {
      hits = await searchKnowledge(query, 10)
    } catch (error) {
      searchError = error instanceof Error ? error.message : 'Search failed'
    }
  }
  const run = status.lastRun
  const runState = status.running || run?.status === 'running' ? 'running' : (run?.status ?? 'never')
  const runFlag = ({ done: { tone: 'green', label: 'Up to date' }, running: { tone: 'amber', label: 'Indexing' }, failed: { tone: 'red', label: 'Last run failed' } } as const)[runState as 'done'] ?? { tone: 'off' as const, label: run ? run.status : 'Never indexed' }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Knowledge</h1>
          <p>Search everything the company and Tarun have published: programmes, consulting, speaking, case studies, articles, FAQ, the portfolio, the docs and the company profile.</p>
        </div>
      </div>

      <form className="kn-search" method="get" role="search" aria-label="Search the knowledge base">
        <label className="visually-hidden" htmlFor="kn-q">
          Search the knowledge base
        </label>
        <input id="kn-q" className="input" type="search" name="q" defaultValue={query} placeholder="Which programmes cover AI for sales teams?" maxLength={300} />
        <button type="submit" className="btn btn-primary">
          <Search className="icon-sm" aria-hidden="true" />
          Search
        </button>
      </form>

      <div className="kn-layout">
        <section className="d3-section" aria-labelledby="results-title">
          <SectionHead id="results-title" title={query ? 'Results' : 'Search results'} meta={query && hits.length ? 'Closest by meaning first' : undefined} />
          {searchError ? <p className="alert">Search failed: {searchError}</p> : null}
          {!status.chunks ? (
            <EmptyState icon={BookOpen} title="The knowledge base is empty">
              {user?.role === 'admin' ? 'Run a re-index to read the sources into the vector store.' : 'Ask an admin to run a re-index.'}
            </EmptyState>
          ) : !query ? (
            <p className="meta">Type a question or a topic. Each result shows the passage and the file it came from.</p>
          ) : hits.length ? (
            <ol className="kn-results">
              {hits.map((hit) => {
                const external = repoLink(hit.sourcePath)
                return (
                  <li key={hit.id} className="kn-card">
                    <div className="kn-card-top">
                      <Link className="d3-chip" href={sourceHref(hit.sourcePath)}>
                        <FileText className="icon-sm" aria-hidden="true" />
                        {hit.sourcePath}
                      </Link>
                      {external ? (
                        <a className="d3-chip" href={external} rel="noreferrer" target="_blank">
                          GitHub
                        </a>
                      ) : null}
                      <span className="kn-score num" title="Similarity to the search, 1 is identical">
                        {hit.similarity.toFixed(2)}
                      </span>
                    </div>
                    <h3>
                      <Link href={sourceHref(hit.sourcePath)}>{hit.title}</Link>
                    </h3>
                    <p className="kn-snippet">{hit.content.length > 360 ? `${hit.content.slice(0, 360).trimEnd()}…` : hit.content}</p>
                  </li>
                )
              })}
            </ol>
          ) : (
            <EmptyState icon={Search} title="No passages found" compact>
              Try other words; search matches meaning, so a plain question works best.
            </EmptyState>
          )}
        </section>

        <aside className="kn-side" aria-label="Index">
          <section className="d3-section" aria-labelledby="index-title">
            <SectionHead id="index-title" title="Index" meta={<Flag tone={runFlag.tone}>{runFlag.label}</Flag>} />
            <dl className="kn-figures">
              <dt>Documents</dt>
              <dd className="num">{status.documents.length}</dd>
              <dt>Chunks</dt>
              <dd className="num">{status.chunks}</dd>
              <dt>Model</dt>
              <dd>{status.model}</dd>
              <dt>Last run</dt>
              <dd>{run ? formatDateTime(run.startedAt) : 'Never'}</dd>
            </dl>
            {run?.message ? <p className="meta">{run.message}</p> : null}
            {user?.role === 'admin' ? (
              <ActionForm action={reindexAction} submitLabel="Re-index" pendingLabel="Indexing, this can take a minute" submitClassName="btn btn-quiet" reset={false}>
                <label className="check">
                  <input type="checkbox" name="force" />
                  <span>Re-embed unchanged files too</span>
                </label>
              </ActionForm>
            ) : null}
          </section>

          <section className="d3-section" aria-labelledby="docs-title">
            <SectionHead id="docs-title" title="Sources" meta={plural(status.documents.length, 'document')} />
            {status.documents.length ? (
              <ul className="kn-sources">
                {status.documents.map((doc) => (
                  <li key={doc.id}>
                    <Link href={sourceHref(doc.sourcePath)} title={doc.sourcePath}>
                      {doc.title}
                    </Link>
                    <span className="num" title="Chunks">
                      {doc.chunkCount}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="meta">No sources indexed yet.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
