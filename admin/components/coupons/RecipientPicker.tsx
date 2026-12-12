'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { Search, X } from 'lucide-react'
import { searchPeopleAction } from '@/lib/actions/coupons'

export type PickedPerson = { contactId: string; email: string; name: string; organisation?: string | null }

// Choose people from the CRM by name, email or organisation; each choice is sent as a `recipient` field.
// Clears itself when the surrounding form resets after a successful submit.
export function RecipientPicker({ initial = [] }: { initial?: PickedPerson[] }) {
  const [picked, setPicked] = useState<PickedPerson[]>(initial)
  const [q, setQ] = useState('')
  const [results, setResults] = useState<PickedPerson[]>([])
  const [pending, start] = useTransition()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const form = box.current?.closest('form')
    if (!form) return
    const clear = () => {
      setPicked([])
      setQ('')
      setResults([])
    }
    form.addEventListener('reset', clear)
    return () => form.removeEventListener('reset', clear)
  }, [])

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return
    const t = setTimeout(() => start(async () => setResults(await searchPeopleAction(term))), 250)
    return () => clearTimeout(t)
  }, [q])

  const shown = q.trim().length >= 2 ? results.filter((r) => !picked.some((p) => p.email === r.email)) : []
  const add = (p: PickedPerson) => {
    setPicked((list) => (list.some((x) => x.email === p.email) ? list : [...list, p]))
    setQ('')
    setResults([])
  }

  return (
    <div className="field wide cp-picker" ref={box}>
      <label htmlFor="cp-people">People from the CRM</label>
      <div className="cp-search">
        <Search size={15} aria-hidden="true" />
        <input
          id="cp-people"
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              if (shown[0]) add(shown[0])
            }
          }}
          placeholder="Search by name, email or organisation"
          autoComplete="off"
          role="combobox"
          aria-expanded={shown.length > 0}
          aria-controls="cp-people-list"
        />
      </div>
      {shown.length ? (
        <ul className="cp-results" id="cp-people-list" role="listbox">
          {shown.map((r) => (
            <li key={r.contactId} role="option" aria-selected="false">
              <button type="button" onClick={() => add(r)}>
                <strong>{r.name || r.email}</strong>
                <span>{[r.email, r.organisation].filter(Boolean).join(', ')}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : q.trim().length >= 2 && !pending ? (
        <p className="small muted">Nobody matches. Type their email in the box below instead.</p>
      ) : null}
      {picked.length ? (
        <ul className="cp-chips" aria-label="Chosen people">
          {picked.map((p) => (
            <li key={p.email}>
              <input type="hidden" name="recipient" value={JSON.stringify({ email: p.email, name: p.name, contactId: p.contactId })} />
              <span>{p.name || p.email}</span>
              <button type="button" aria-label={`Remove ${p.name || p.email}`} onClick={() => setPicked((list) => list.filter((x) => x.email !== p.email))}>
                <X size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
