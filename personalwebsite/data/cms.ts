// Content published from the admin panel. scripts/cms-sync.mjs writes data/cms.json before dev, build and
// typecheck (see docs/superpowers/specs/2026-12-11-site-cms-design.md). With an empty file every value
// below falls back to the defaults written in data/*.ts, so the site renders exactly as the code says.
import cms from './cms.json'

type Documents = Record<string, unknown>

// scripts/cms-export.ts sets this flag so that the exported defaults never include published overrides.
const useDefaults = (globalThis as { __cmsDefaultsOnly?: boolean }).__cmsDefaultsOnly === true
const raw = (cms as { documents?: unknown }).documents
const documents: Documents = !useDefaults && raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Documents) : {}

const kind = (value: unknown) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value)

// The published value for `key` when it exists and has the same JSON kind as the default; else the default.
export function cmsDoc<T>(key: string, fallback: T): T {
  const value = Object.prototype.hasOwnProperty.call(documents, key) ? documents[key] : undefined
  return value !== undefined && kind(value) === kind(fallback) ? (value as T) : fallback
}

// Section order for a page. The `layout.<page>` document lists `{ id, visible }`: listed sections render in
// that order unless hidden, ids the code does not know are ignored, and sections missing from the list are
// appended in code order.
export function cmsLayout<Id extends string>(page: string, codeOrder: readonly Id[]): Id[] {
  const entries = cmsDoc<unknown[]>(`layout.${page}`, [])
  const known = new Set<string>(codeOrder)
  const seen = new Set<string>()
  const order: Id[] = []
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue
    const { id, visible } = entry as { id?: unknown; visible?: unknown }
    if (typeof id !== 'string' || !known.has(id) || seen.has(id)) continue
    seen.add(id)
    if (visible !== false) order.push(id as Id)
  }
  for (const id of codeOrder) if (!seen.has(id)) order.push(id)
  return order
}
