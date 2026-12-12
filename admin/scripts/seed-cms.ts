// Seeds the website content documents from each site's cms/defaults.json.
//   npm run cms:seed              insert documents that do not exist yet (published edits are never touched)
//   npm run cms:seed -- --force   also overwrite existing documents whose value differs from the defaults
//   npm run cms:seed -- --site brand
// Site folders: BRAND_LOCAL_DIR / PORTFOLIO_LOCAL_DIR when set, else <KNOWLEDGE_ROOT>/nextjs and
// <KNOWLEDGE_ROOT>/personalwebsite (KNOWLEDGE_ROOT defaults to the repo root, "..").
import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { closeDb } from '../db'
import { parseDefaults, seedSite } from '../lib/cms/seed'
import { isSite, sites, type Site } from '../lib/cms/types'

const FOLDERS: Record<Site, { env: string; folder: string }> = {
  brand: { env: 'BRAND_LOCAL_DIR', folder: 'nextjs' },
  portfolio: { env: 'PORTFOLIO_LOCAL_DIR', folder: 'personalwebsite' },
}

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`)
  return index > -1 ? process.argv[index + 1] : undefined
}

function defaultsPath(site: Site) {
  const { env, folder } = FOLDERS[site]
  const dir = process.env[env]?.trim() || path.join(process.env.KNOWLEDGE_ROOT?.trim() || '..', folder)
  return path.resolve(dir, 'cms', 'defaults.json')
}

async function main() {
  const force = process.argv.includes('--force')
  const only = arg('site')
  if (only && !isSite(only)) throw new Error(`Unknown site "${only}". Use brand or portfolio.`)
  for (const site of sites) {
    if (only && site !== only) continue
    const file = defaultsPath(site)
    let raw: string
    try {
      raw = await readFile(file, 'utf8')
    } catch {
      console.log(`${site}: skipped, ${file} not found (run "npm run cms:export" in the site folder first).`)
      continue
    }
    const parsed = parseDefaults(JSON.parse(raw), site)
    if (!parsed.ok) {
      console.log(`${site}: skipped, ${parsed.error}`)
      process.exitCode = 1
      continue
    }
    const result = await seedSite(site, parsed.data, { force })
    console.log(`${site}: ${result.inserted.length} added, ${result.overwritten.length} overwritten, ${result.kept.length} kept as published.`)
  }
}

main()
  .catch((error) => {
    console.error('Seed failed:', error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(() => closeDb())
