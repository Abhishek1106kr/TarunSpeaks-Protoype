'use client'

import Link from 'next/link'
import { useDeferredValue, useState } from 'react'
import { ChevronRight, Search } from 'lucide-react'
import { useSiteDraft } from './draft'
import { docHref } from './sites'

export type DocRow = { key: string; label: string; group: string; description: string | null; version: number; updatedAt: string; updatedAgo: string; updatedByName: string | null; pendingChanges: number }

// The site's documents grouped as the site groups them, with a filter and change badges.
export function DocumentList({ site, docs }: { site: string; docs: DocRow[] }) {
  const [query, setQuery] = useState('')
  const q = useDeferredValue(query.trim().toLowerCase())
  const draft = useSiteDraft(site)
  const shown = q ? docs.filter((d) => `${d.label} ${d.key} ${d.group} ${d.description ?? ''}`.toLowerCase().includes(q)) : docs
  const groups = new Map<string, DocRow[]>()
  for (const d of shown) groups.set(d.group || 'Other', [...(groups.get(d.group || 'Other') ?? []), d])
  const drafted = Object.values(draft)

  return (
    <div className="cms-doclist">
      <div className="cms-doclist-bar">
        <label className="cms-search">
          <Search className="icon-sm" aria-hidden="true" />
          <span className="visually-hidden">Filter documents</span>
          <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter by name, page or key" />
        </label>
        <span className="meta" aria-live="polite">
          {q ? `${shown.length} of ${docs.length}` : `${docs.length} documents`}
        </span>
      </div>
      {drafted.length ? (
        <p className="notice cms-notice" role="status">
          You have unsent edits in {drafted.length === 1 ? 'one document' : `${drafted.length} documents`}. Open any of them to review and propose the changes.
        </p>
      ) : null}
      {groups.size ? (
        [...groups].map(([group, rows]) => (
          <section key={group} className="cms-docgroup" aria-labelledby={`g-${group.replace(/\W+/g, "-")}`}>
            <div className="sec-head">
              <h2 id={`g-${group.replace(/\W+/g, "-")}`}>{group}</h2>
              <span className="sec-meta">{rows.length}</span>
            </div>
            <ul className="cms-docs">
              {rows.map((d) => (
                <li key={d.key} className="cms-doc">
                  <div className="cms-doc-text">
                    <Link className="cms-doc-link" href={docHref(site, d.key)}>
                      {d.label}
                    </Link>
                    {d.description ? <span className="cms-doc-desc">{d.description}</span> : null}
                    <span className="cms-doc-meta">
                      <code>{d.key}</code>
                      <span>
                        v{d.version}, updated <time dateTime={d.updatedAt}>{d.updatedAgo}</time>
                        {d.updatedByName ? ` by ${d.updatedByName}` : ''}
                      </span>
                    </span>
                  </div>
                  <span className="cms-doc-end">
                    {draft[d.key] ? <span className="flag f-amber">Unsent edits</span> : null}
                    {d.pendingChanges ? <span className="flag f-blue">{d.pendingChanges === 1 ? '1 change waiting' : `${d.pendingChanges} changes waiting`}</span> : null}
                    <ChevronRight className="icon-sm cms-doc-chev" aria-hidden="true" />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <div className="empty empty-compact">
          <strong>No documents match &ldquo;{query}&rdquo;</strong>
          <p>Try a shorter word, or clear the filter.</p>
        </div>
      )}
    </div>
  )
}
