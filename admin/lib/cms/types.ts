// Website content (CMS) types shared by the server code, the server actions and the panel UI. Client safe.

export const sites = ['brand', 'portfolio'] as const
export type Site = (typeof sites)[number]
export const isSite = (value: unknown): value is Site => typeof value === 'string' && (sites as readonly string[]).includes(value)

const SITE_LABELS: Record<Site, string> = { brand: 'TarunSpeaks', portfolio: 'Tarun Makhija' }
export const siteLabel = (site: Site) => SITE_LABELS[site]

export const changeStatuses = ['pending', 'approved', 'rejected', 'superseded', 'failed'] as const
export type ChangeStatus = (typeof changeStatuses)[number]

export type DiffKind = 'added' | 'removed' | 'changed' | 'moved'

// One path-level difference. `path` is relative to the document: '' (whole document), 'hero.title', '[2].quote'.
// For `moved`, before and after are the old and new zero-based index.
export type DiffEntry = { key: string; path: string; kind: DiffKind; before: unknown; after: unknown; text: string }

export type ChangeAuthor = { userId: string } | { agent: string }

export type PublishResult = { ok: boolean; version: number; local: string | null; hook: string | null; message: string }
