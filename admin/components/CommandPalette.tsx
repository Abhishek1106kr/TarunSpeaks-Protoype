'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, CornerDownLeft, FileText, Search, User } from 'lucide-react'

type Page = { href: string; label: string }
type Result = { group: string; href: string; label: string; sub?: string; kind: 'page' | 'lead' | 'contact' | 'knowledge' }

const kindIcon = { page: CornerDownLeft, lead: FileText, contact: User, knowledge: BookOpen }

// Ctrl+K: jump to a page, or search leads, contacts and the knowledge base (GET /api/search, session only).
export function CommandPalette({ open, onClose, pages }: { open: boolean; onClose: () => void; pages: Page[] }) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [remote, setRemote] = useState<Result[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    input.current?.focus()
    return () => previous?.focus()
  }, [open])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        if (response.ok) setRemote((await response.json()).results)
      } catch {
        /* aborted or offline: keep the page matches */
      } finally {
        setLoading(false)
      }
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const pageMatches: Result[] = pages.filter((p) => !q || p.label.toLowerCase().includes(q)).map((p) => ({ group: 'Pages', href: p.href, label: p.label, kind: 'page' }))
    return [...pageMatches, ...(q.length >= 2 ? remote : [])]
  }, [pages, query, remote])

  if (!open) return null

  function go(result: Result | undefined) {
    if (!result) return
    onClose()
    setQuery('')
    router.push(result.href)
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') onClose()
    else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => Math.min(i + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      go(results[active])
    }
  }

  let lastGroup = ''
  return (
    <div className="palette-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search and jump" onKeyDown={onKeyDown}>
        <div className="palette-input">
          <Search className="icon" aria-hidden="true" />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            placeholder="Jump to a page, or search leads, contacts and knowledge"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={results[active] ? `palette-${active}` : undefined}
          />
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Esc
          </button>
        </div>
        <div className="palette-results" id="palette-results" role="listbox" aria-label="Results" aria-busy={loading}>
          {results.length === 0 ? <p className="palette-group">{loading ? 'Searching' : 'No matches'}</p> : null}
          {results.map((result, i) => {
            const Icon = kindIcon[result.kind]
            const header = result.group !== lastGroup ? result.group : null
            lastGroup = result.group
            return (
              <div key={`${result.group}-${result.href}-${i}`}>
                {header ? <p className="palette-group">{header}</p> : null}
                <button type="button" id={`palette-${i}`} role="option" aria-selected={i === active} className="palette-item" onMouseEnter={() => setActive(i)} onClick={() => go(result)}>
                  <Icon className="icon-sm" aria-hidden="true" />
                  <span>{result.label}</span>
                  {result.sub ? <span className="sub">{result.sub}</span> : null}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
