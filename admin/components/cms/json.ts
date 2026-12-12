// Pure helpers for the schema-less editor. Client and server safe.

export type Path = (string | number)[]

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// "heroTitle" -> "Hero title", "cta_label" -> "Cta label", "faq2" -> "Faq 2".
export function words(key: string | number): string {
  if (typeof key === 'number') return `Item ${key + 1}`
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-zA-Z])(\d)/g, '$1 $2')
    .replace(/[_.-]+/g, ' ')
    .trim()
    .toLowerCase()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

export const isLongText = (v: string) => v.length > 80 || v.includes('\n')

const imagePattern = /\.(jpe?g|png|webp|avif|gif|svg)(\?.*)?$/i
export const looksLikeImage = (v: unknown): boolean => typeof v === 'string' && v.length < 500 && (v.startsWith('/images/') || imagePattern.test(v))

// A short title for a list item: its first non-empty string field that is not an image path or a URL.
export function itemTitle(item: unknown, index: number): string {
  const clip = (raw: string) => {
    const s = raw.replace(/\s+/g, ' ')
    return s.length > 72 ? `${s.slice(0, 70).trimEnd()}...` : s
  }
  if (typeof item === 'string') return item.trim() ? clip(item.trim()) : `Item ${index + 1}`
  if (typeof item === 'number' || typeof item === 'boolean') return String(item)
  if (isObject(item)) {
    const strings = Object.values(item).filter((v): v is string => typeof v === 'string' && v.trim() !== '')
    const best = strings.find((s) => !looksLikeImage(s) && !/^https?:\/\//.test(s) && !s.startsWith('/')) ?? strings[0]
    if (best) return clip(best.trim())
  }
  return `Item ${index + 1}`
}

// The same shape with empty values: used by "Add item".
export function emptyLike(v: unknown): JsonValue {
  if (typeof v === 'string') return ''
  if (typeof v === 'number') return 0
  if (typeof v === 'boolean') return false
  if (Array.isArray(v)) return []
  if (isObject(v)) return Object.fromEntries(Object.entries(v).map(([k, child]) => [k, emptyLike(child)]))
  return null
}

export function getAt(root: unknown, path: Path): unknown {
  let cur: unknown = root
  for (const part of path) {
    if (cur === null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string | number, unknown>)[part]
  }
  return cur
}

// Immutable set: copies only the containers along the path.
export function setAt(root: unknown, path: Path, value: unknown): unknown {
  if (path.length === 0) return value
  const [head, ...rest] = path
  if (Array.isArray(root)) {
    const copy = root.slice()
    copy[head as number] = setAt(root[head as number], rest, value)
    return copy
  }
  const obj = isObject(root) ? root : {}
  return { ...obj, [head]: setAt(obj[head as string], rest, value) }
}

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export const isLayoutValue = (key: string, v: unknown): v is { id: string; visible: boolean }[] =>
  key.startsWith('layout.') && Array.isArray(v) && v.every((s) => isObject(s) && typeof s.id === 'string')

export type DraftDiff = { path: string; label: string; kind: 'added' | 'removed' | 'changed' | 'moved'; before: unknown; after: unknown }

const preview = (v: unknown) => {
  if (v === undefined) return ''
  if (typeof v === 'string') return v
  return JSON.stringify(v)
}
export const previewText = (v: unknown, max = 160) => {
  const s = preview(v)
  return s.length > max ? `${s.slice(0, max - 3)}...` : s
}

function pathLabel(path: Path, root: unknown): string {
  const parts: string[] = []
  let cur: unknown = root
  for (const p of path) {
    if (typeof p === 'number') parts.push(`${itemTitle(Array.isArray(cur) ? cur[p] : undefined, p)}`)
    else parts.push(words(p))
    cur = cur !== null && typeof cur === 'object' ? (cur as Record<string | number, unknown>)[p] : undefined
  }
  return parts.join(' / ')
}

// A readable list of what changed between two values of one document. Mirrors the backend diff closely enough for a preview.
export function draftDiff(before: unknown, after: unknown, path: Path = [], root = after): DraftDiff[] {
  if (same(before, after)) return []
  const at = (p: Path) => ({ path: p.map((x) => (typeof x === 'number' ? `[${x}]` : `.${x}`)).join('').replace(/^\./, ''), label: pathLabel(p, root) || 'Whole document' })
  if (Array.isArray(before) && Array.isArray(after)) {
    const bs = before.map((x) => JSON.stringify(x))
    const as = after.map((x) => JSON.stringify(x))
    // Pair identical items first, then pair the leftovers in order (edited in place); the rest were added or removed.
    const pairOf = new Array<number>(after.length).fill(-1)
    const usedBefore = new Set<number>()
    as.forEach((s, i) => {
      const j = bs.findIndex((b, k) => b === s && !usedBefore.has(k))
      if (j >= 0) {
        pairOf[i] = j
        usedBefore.add(j)
      }
    })
    const freeBefore = bs.map((_, k) => k).filter((k) => !usedBefore.has(k))
    const edited = new Set<number>()
    as.forEach((_, i) => {
      if (pairOf[i] < 0 && freeBefore.length && before.length === after.length) {
        pairOf[i] = freeBefore.shift() as number
        edited.add(i)
      }
    })
    // Items outside the longest run that kept its relative order are the ones that moved.
    const paired = pairOf.map((j, i) => ({ i, j })).filter((p) => p.j >= 0)
    const keep = new Set(longestIncreasing(paired.map((p) => p.j)).map((k) => paired[k].i))
    const out: DraftDiff[] = []
    for (const { i, j } of paired) {
      if (!keep.has(i)) out.push({ ...at([...path, i]), kind: 'moved', before: j + 1, after: i + 1 })
      if (edited.has(i)) out.push(...draftDiff(before[j], after[i], [...path, i], root))
    }
    as.forEach((_, i) => {
      if (pairOf[i] < 0) out.push({ ...at([...path, i]), kind: 'added', before: undefined, after: after[i] })
    })
    freeBefore.forEach((k) => out.push({ path: at([...path, k]).path, label: [pathLabel(path, root), itemTitle(before[k], k)].filter(Boolean).join(' / '), kind: 'removed', before: before[k], after: undefined }))
    return out
  }
  if (isObject(before) && isObject(after)) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)])
    const out: DraftDiff[] = []
    for (const k of keys) {
      if (!(k in before)) out.push({ ...at([...path, k]), kind: 'added', before: undefined, after: after[k] })
      else if (!(k in after)) out.push({ ...at([...path, k]), kind: 'removed', before: before[k], after: undefined })
      else out.push(...draftDiff(before[k], after[k], [...path, k], root))
    }
    return out
  }
  return [{ ...at(path), kind: 'changed', before, after }]
}

// Indexes (into `xs`) of one longest strictly increasing subsequence.
function longestIncreasing(xs: number[]): number[] {
  const tails: number[] = []
  const prev = new Array<number>(xs.length).fill(-1)
  xs.forEach((x, i) => {
    let lo = 0
    let hi = tails.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (xs[tails[mid]] < x) lo = mid + 1
      else hi = mid
    }
    if (lo > 0) prev[i] = tails[lo - 1]
    tails[lo] = i
  })
  const out: number[] = []
  for (let k = tails.length ? tails[tails.length - 1] : -1; k >= 0; k = prev[k]) out.unshift(k)
  return out
}
