import { ArrowRight } from 'lucide-react'
import { previewText, words } from './json'

export type DiffRow = { key?: string; docLabel?: string; label: string; kind: 'added' | 'removed' | 'changed' | 'moved'; before: unknown; after: unknown }

const kindLabel = { added: 'Added', removed: 'Removed', changed: 'Changed', moved: 'Moved' } as const
const kindTone = { added: 'green', removed: 'red', changed: 'blue', moved: 'off' } as const

// A change as a reader sees it: what, where, before and after. Works in server and client components.
export function DiffList({ rows, limit = 200, showDoc = true }: { rows: DiffRow[]; limit?: number; showDoc?: boolean }) {
  if (!rows.length) return <p className="meta">No differences.</p>
  const shown = rows.slice(0, limit)
  return (
    <>
      <ul className="cms-diff">
        {shown.map((row, i) => (
          <li key={i} className="cms-diff-row">
            <div className="cms-diff-where">
              <span className={`flag f-${kindTone[row.kind]}`}>{kindLabel[row.kind]}</span>
              <span className="cms-diff-label">
                {showDoc && row.docLabel ? <b>{row.docLabel}</b> : null}
                {showDoc && row.docLabel && row.label ? ' / ' : null}
                {row.label}
              </span>
            </div>
            {row.kind === 'moved' ? (
              <p className="cms-diff-move">
                Position {String(row.before)} <ArrowRight className="icon-xs" aria-label="to" role="img" /> {String(row.after)}
              </p>
            ) : (
              <div className="cms-diff-values">
                {row.kind !== 'added' ? (
                  <p className="cms-before">
                    <span className="visually-hidden">Before: </span>
                    {previewText(row.before, 400) || <i>Empty</i>}
                  </p>
                ) : null}
                {row.kind !== 'removed' ? (
                  <p className="cms-after">
                    <span className="visually-hidden">After: </span>
                    {previewText(row.after, 400) || <i>Empty</i>}
                  </p>
                ) : null}
              </div>
            )}
          </li>
        ))}
      </ul>
      {rows.length > shown.length ? <p className="meta">And {rows.length - shown.length} more.</p> : null}
    </>
  )
}

// "[2].quote" -> "Item 3 / Quote", "hero.title" -> "Hero / Title".
export function pathLabel(path: string): string {
  if (!path) return 'Whole document'
  const parts = path.match(/\[\d+\]|[^.[\]]+/g) ?? []
  return parts.map((p) => (p.startsWith('[') ? `Item ${Number(p.slice(1, -1)) + 1}` : words(p))).join(' / ')
}

// Backend diff entries to rows. `moved` indexes are zero-based there; people count from 1.
export function toDiffRows(diff: { key: string; path: string; kind: DiffRow['kind']; before: unknown; after: unknown }[], labels: Record<string, string> = {}): DiffRow[] {
  return diff.map((d) => ({
    key: d.key,
    docLabel: labels[d.key] ?? d.key,
    label: pathLabel(d.path),
    kind: d.kind,
    before: d.kind === 'moved' && typeof d.before === 'number' ? d.before + 1 : d.before,
    after: d.kind === 'moved' && typeof d.after === 'number' ? d.after + 1 : d.after,
  }))
}
