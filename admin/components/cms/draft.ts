'use client'

import { useSyncExternalStore } from 'react'

// Unsent edits, per site, kept in sessionStorage so moving between documents of one site keeps them.
// One change request covers every edited document of a site. Closing the tab loses them (the editor warns first).

// `original` is the published value the edits started from, kept for the diff preview.
export type DraftEntry = { value: unknown; original: unknown; baseVersion: number; label: string }
export type SiteDraft = Record<string, DraftEntry>

const EMPTY: SiteDraft = Object.freeze({}) as SiteDraft
const cache = new Map<string, SiteDraft>()
const listeners = new Set<() => void>()
const storageKey = (site: string) => `cms-draft:${site}`

function read(site: string): SiteDraft {
  const hit = cache.get(site)
  if (hit) return hit
  let parsed: SiteDraft = EMPTY
  try {
    const raw = window.sessionStorage.getItem(storageKey(site))
    if (raw) parsed = JSON.parse(raw) as SiteDraft
  } catch {
    parsed = EMPTY
  }
  cache.set(site, parsed)
  return parsed
}

function write(site: string, next: SiteDraft) {
  cache.set(site, next)
  try {
    if (Object.keys(next).length) window.sessionStorage.setItem(storageKey(site), JSON.stringify(next))
    else window.sessionStorage.removeItem(storageKey(site))
  } catch {
    // Storage full or blocked: the draft still lives in memory for this page.
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSiteDraft(site: string): SiteDraft {
  return useSyncExternalStore(
    subscribe,
    () => read(site),
    () => EMPTY,
  )
}

export function setDraft(site: string, key: string, entry: DraftEntry | null) {
  const current = read(site)
  const next = { ...current }
  if (entry) next[key] = entry
  else delete next[key]
  write(site, next)
}

export function clearDraft(site: string) {
  write(site, {})
}
