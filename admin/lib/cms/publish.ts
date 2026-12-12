// Publishing a site: the published documents go to the site's data/cms.json (local development, BRAND_LOCAL_DIR /
// PORTFOLIO_LOCAL_DIR) and/or trigger its Vercel Deploy Hook (BRAND_DEPLOY_HOOK_URL / PORTFOLIO_DEPLOY_HOOK_URL),
// whose build fetches the content through the public API.
import { randomBytes } from 'node:crypto'
import { mkdir, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { desc, eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import type { PublishResult, Site } from './types'

const { siteDocuments } = schema

const envPrefix = (site: Site) => (site === 'brand' ? 'BRAND' : 'PORTFOLIO')
export const localDir = (site: Site) => process.env[`${envPrefix(site)}_LOCAL_DIR`]?.trim() || null
export const deployHook = (site: Site) => process.env[`${envPrefix(site)}_DEPLOY_HOOK_URL`]?.trim() || null

// The public content shape: { site, version, publishedAt, documents }. `version` is the sum of document versions,
// so it grows with every approved change.
export async function getPublishedContent(site: Site) {
  const rows = await getDb()
    .select({ key: siteDocuments.key, value: siteDocuments.value, version: siteDocuments.version, updatedAt: siteDocuments.updatedAt })
    .from(siteDocuments)
    .where(eq(siteDocuments.site, site))
    .orderBy(desc(siteDocuments.updatedAt))
  const documents: Record<string, unknown> = {}
  for (const row of [...rows].sort((a, b) => a.key.localeCompare(b.key))) documents[row.key] = row.value
  return {
    site,
    version: rows.reduce((sum, r) => sum + r.version, 0),
    publishedAt: rows[0]?.updatedAt.toISOString() ?? null,
    documents,
  }
}

// Write via a temporary file and rename, so a site dev server never reads a half-written file.
export async function writeJsonAtomic(file: string, data: unknown) {
  await mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.${randomBytes(6).toString('hex')}.tmp`
  try {
    await writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
    await rename(tmp, file)
  } catch (error) {
    await unlink(tmp).catch(() => {})
    throw error
  }
}

export async function publishSite(site: Site): Promise<PublishResult> {
  const content = await getPublishedContent(site)
  const parts: string[] = []
  let ok = true
  let local: string | null = null
  let hook: string | null = null

  const dir = localDir(site)
  if (dir) {
    const file = path.resolve(/* turbopackIgnore: true */ dir, 'data', 'cms.json')
    try {
      await writeJsonAtomic(file, content)
      local = file
      parts.push(`Wrote ${path.join(path.basename(path.resolve(/* turbopackIgnore: true */ dir)), 'data', 'cms.json')}`)
    } catch (error) {
      ok = false
      parts.push(`Could not write the local file: ${error instanceof Error ? error.message : 'unknown error'}`)
    }
  }

  const url = deployHook(site)
  if (url) {
    try {
      const response = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(15_000) })
      if (response.ok) {
        hook = 'triggered'
        parts.push('Deploy started (live in about 1 to 2 minutes)')
      } else {
        ok = false
        hook = `HTTP ${response.status}`
        parts.push(`Deploy hook answered HTTP ${response.status}`)
      }
    } catch (error) {
      ok = false
      hook = error instanceof Error ? error.message : 'request failed'
      parts.push(`Deploy hook failed: ${hook}`)
    }
  }

  if (!dir && !url) parts.push('Saved. No local folder or deploy hook is configured, so the site picks it up on its next build')
  return { ok, version: content.version, local, hook, message: `${parts.join('. ')}.` }
}
