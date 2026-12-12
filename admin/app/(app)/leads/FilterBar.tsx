'use client'

import { useEffect, useRef } from 'react'
import { Search } from 'lucide-react'
import { Kbd } from '@/components/ui'
import s from './pipeline.module.css'

// Search and source filter. Ctrl F (Cmd F) focuses the search the first time; pressed again while it has focus, the browser's own find opens.
export function FilterBar({ q, source, sources, hidden, label, placeholder }: { q?: string; source?: string; sources?: { value: string; label: string }[]; hidden: Record<string, string | undefined>; label: string; placeholder: string }) {
  const input = useRef<HTMLInputElement>(null)
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f' && document.activeElement !== input.current) {
        event.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <form ref={form} className={s.filters} method="get" role="search" aria-label={label}>
      {Object.entries(hidden).map(([name, value]) => (value ? <input key={name} type="hidden" name={name} value={value} /> : null))}
      {sources ? (
        <label>
          <span className="visually-hidden">Source</span>
          <select className={s.control} name="source" defaultValue={source ?? ''} onChange={() => form.current?.requestSubmit()}>
            <option value="">All sources</option>
            {sources.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className={s.search}>
        <span className="visually-hidden">Search</span>
        <Search className={s.searchIcon} aria-hidden="true" />
        <input ref={input} className={s.control} type="search" name="q" defaultValue={q} placeholder={placeholder} maxLength={200} aria-keyshortcuts="Control+F" />
        <span className={s.searchKbd}>
          <Kbd>Ctrl F</Kbd>
        </span>
      </label>
    </form>
  )
}
