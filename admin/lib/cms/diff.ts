// Path-level diff between two JSON values, for change requests and approval emails. Pure, so tests cover it directly.
// Arrays are matched by item identity (an `id`, `key` or `slug` field, else the item's content), so a reorder shows
// as `moved` instead of every position changing. An edited item without an id pairs with the item it replaced and
// shows field-level changes.
import type { DiffEntry, DiffKind } from './types'

type Json = unknown

export type JsonKind = 'array' | 'object' | 'string' | 'number' | 'boolean' | 'null'

export function jsonKind(value: Json): JsonKind {
  if (value === null || value === undefined) return 'null'
  if (Array.isArray(value)) return 'array'
  if (typeof value === 'object') return 'object'
  return typeof value as 'string' | 'number' | 'boolean'
}

// Stable stringify (sorted object keys), so two equal values always compare equal.
export function stableStringify(value: Json): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.keys(value as Record<string, unknown>)
      .sort()
      .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`)
    return `{${entries.join(',')}}`
  }
  return JSON.stringify(value ?? null)
}

export const deepEqual = (a: Json, b: Json) => stableStringify(a) === stableStringify(b)

const IDENTITY_FIELDS = ['id', 'key', 'slug'] as const

function identity(item: Json): string {
  if (item && typeof item === 'object' && !Array.isArray(item)) {
    for (const field of IDENTITY_FIELDS) {
      const v = (item as Record<string, unknown>)[field]
      if (typeof v === 'string' || typeof v === 'number') return `${field}:${v}`
    }
  }
  return `v:${stableStringify(item)}`
}

const joinKey = (path: string, key: string) => (/^[A-Za-z_$][\w$]*$/.test(key) ? (path ? `${path}.${key}` : key) : `${path}[${JSON.stringify(key)}]`)
const joinIndex = (path: string, index: number) => `${path}[${index}]`

// Longest increasing subsequence over old indices (in new order): those items kept their relative order.
function stableSet(oldIndices: number[]): Set<number> {
  const n = oldIndices.length
  const tails: number[] = []
  const prev = new Array<number>(n).fill(-1)
  for (let i = 0; i < n; i++) {
    let lo = 0
    let hi = tails.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (oldIndices[tails[mid]] < oldIndices[i]) lo = mid + 1
      else hi = mid
    }
    if (lo > 0) prev[i] = tails[lo - 1]
    tails[lo] = i
  }
  const keep = new Set<number>()
  let k = tails.length ? tails[tails.length - 1] : -1
  while (k >= 0) {
    keep.add(oldIndices[k])
    k = prev[k]
  }
  return keep
}

type Raw = { path: string; kind: DiffKind; before: Json; after: Json }

function diffInto(before: Json, after: Json, path: string, out: Raw[]) {
  if (deepEqual(before, after)) return
  const bk = jsonKind(before)
  const ak = jsonKind(after)
  if (bk !== ak || (bk !== 'array' && bk !== 'object')) {
    out.push({ path, kind: 'changed', before: before ?? null, after: after ?? null })
    return
  }
  if (bk === 'object') {
    const b = before as Record<string, unknown>
    const a = after as Record<string, unknown>
    const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])]
    for (const key of keys) {
      const p = joinKey(path, key)
      if (!(key in a) || a[key] === undefined) {
        if (b[key] !== undefined) out.push({ path: p, kind: 'removed', before: b[key], after: null })
      } else if (!(key in b) || b[key] === undefined) out.push({ path: p, kind: 'added', before: null, after: a[key] })
      else diffInto(b[key], a[key], p, out)
    }
    return
  }
  diffArray(before as Json[], after as Json[], path, out)
}

function diffArray(before: Json[], after: Json[], path: string, out: Raw[]) {
  const bIds = before.map(identity)
  const aIds = after.map(identity)
  if (new Set(bIds).size !== bIds.length || new Set(aIds).size !== aIds.length) {
    // Duplicate items: compare position by position.
    const n = Math.max(before.length, after.length)
    for (let i = 0; i < n; i++) {
      if (i >= after.length) out.push({ path: joinIndex(path, i), kind: 'removed', before: before[i], after: null })
      else if (i >= before.length) out.push({ path: joinIndex(path, i), kind: 'added', before: null, after: after[i] })
      else diffInto(before[i], after[i], joinIndex(path, i), out)
    }
    return
  }
  const oldIndexOf = new Map(bIds.map((id, i) => [id, i]))
  // Pairs of [oldIndex, newIndex].
  const matched: [number, number][] = []
  const addedIdx: number[] = []
  aIds.forEach((id, j) => {
    const i = oldIndexOf.get(id)
    if (i === undefined) addedIdx.push(j)
    else matched.push([i, j])
  })
  const matchedOld = new Set(matched.map(([i]) => i))
  const removedIdx = before.map((_, i) => i).filter((i) => !matchedOld.has(i))

  // Pair leftover removed and added items without an id, of the same kind, in order: an edited item, not a
  // removal plus an addition. Items with an id keep their identity.
  const paired: [number, number][] = []
  const stillAdded: number[] = []
  const stillRemoved = [...removedIdx]
  for (const j of addedIdx) {
    const at = aIds[j].startsWith('v:') ? stillRemoved.findIndex((i) => bIds[i].startsWith('v:') && jsonKind(before[i]) === jsonKind(after[j])) : -1
    if (at >= 0) paired.push([stillRemoved.splice(at, 1)[0], j])
    else stillAdded.push(j)
  }

  const all = [...matched, ...paired].sort((x, y) => x[1] - y[1])
  const keep = stableSet(all.map(([i]) => i))
  for (const [i, j] of all) {
    if (!keep.has(i)) out.push({ path: joinIndex(path, j), kind: 'moved', before: i, after: j })
    diffInto(before[i], after[j], joinIndex(path, j), out)
  }
  for (const i of stillRemoved) out.push({ path: joinIndex(path, i), kind: 'removed', before: before[i], after: null })
  for (const j of stillAdded) out.push({ path: joinIndex(path, j), kind: 'added', before: null, after: after[j] })
}

// Human readable path: '[2].quote' -> 'item 3, quote'; 'hero.title' -> 'hero, title'.
export function readablePath(path: string) {
  if (!path) return ''
  return path
    .replace(/\[(\d+)\]/g, (_m, n: string) => `.item ${Number(n) + 1}`)
    .replace(/\["([^"]*)"\]/g, (_m, k: string) => `.${k}`)
    .split('.')
    .filter(Boolean)
    .join(', ')
}

export function describe(entry: Omit<DiffEntry, 'text'>, label?: string) {
  const where = readablePath(entry.path)
  const doc = label || entry.key
  const target = where ? `${doc}: ${where}` : doc
  switch (entry.kind) {
    case 'added':
      return `${target} added`
    case 'removed':
      return `${target} removed`
    case 'moved':
      return `${doc}: item ${Number(entry.before) + 1} moved to position ${Number(entry.after) + 1}`
    default:
      return `${target} changed`
  }
}

// Diff of one document.
export function diffValues(key: string, before: Json, after: Json, label?: string): DiffEntry[] {
  const raw: Raw[] = []
  diffInto(before, after, '', raw)
  return raw.map((r) => {
    const entry = { key, ...r }
    return { ...entry, text: describe(entry, label) }
  })
}

// Short display form of a value for emails and summaries.
export function preview(value: Json, max = 300): string {
  if (value === null || value === undefined) return ''
  const s = typeof value === 'string' ? value : JSON.stringify(value, null, 1).replace(/\s*\n\s*/g, ' ')
  return s.length > max ? `${s.slice(0, max - 3)}...` : s
}
