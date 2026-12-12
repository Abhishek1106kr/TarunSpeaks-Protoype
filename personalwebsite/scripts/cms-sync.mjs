// Writes data/cms.json, the content published from the admin panel. Runs before dev, build and typecheck,
// and after install. With CMS_URL and CMS_READ_KEY set it fetches the published documents; on any failure,
// or without those variables, it keeps the existing file (or writes an empty one). It never fails the build.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SITE = 'portfolio'
const target = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'cms.json')

function writeAtomic(text) {
  const temp = `${target}.${process.pid}.tmp`
  writeFileSync(temp, text)
  renameSync(temp, target)
}

function ensureFile(reason) {
  let valid = false
  if (existsSync(target)) {
    try {
      const parsed = JSON.parse(readFileSync(target, 'utf8'))
      valid = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
    } catch {
      valid = false
    }
  }
  if (!valid) writeAtomic('{"documents":{}}\n')
  console.log(`[cms-sync] ${reason}; ${valid ? 'kept the existing' : 'wrote an empty'} data/cms.json`)
}

async function main() {
  const base = (process.env.CMS_URL || '').replace(/\/+$/, '')
  const key = process.env.CMS_READ_KEY || ''
  if (!base || !key) return ensureFile('CMS_URL or CMS_READ_KEY not set')
  try {
    const response = await fetch(`${base}/api/public/sites/${SITE}/content`, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) return ensureFile(`fetch failed with HTTP ${response.status}`)
    const body = await response.json()
    const documents = body && typeof body === 'object' ? body.documents : undefined
    if (!documents || typeof documents !== 'object' || Array.isArray(documents)) return ensureFile('response had no documents object')
    writeAtomic(`${JSON.stringify(body, null, 2)}\n`)
    console.log(`[cms-sync] wrote data/cms.json: ${Object.keys(documents).length} documents, version ${body.version ?? 'unknown'}`)
  } catch (error) {
    ensureFile(`fetch failed (${error instanceof Error ? error.message : String(error)})`)
  }
}

main().catch((error) => {
  try {
    ensureFile(`unexpected error (${error instanceof Error ? error.message : String(error)})`)
  } catch {
    // Never fail the build.
  }
})
