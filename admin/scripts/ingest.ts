// Builds or refreshes the knowledge base: npm run ingest  (add --force to re-embed unchanged files).
// Against production, run it from a checkout of the repo with DATABASE_URL pointing at the production database.
import 'dotenv/config'
import { closeDb } from '../db'
import { runIngest } from '../lib/knowledge'

async function main() {
  const started = Date.now()
  const summary = await runIngest({ trigger: 'cli', force: process.argv.includes('--force'), log: (line) => console.log(line) })
  console.log(
    `Done in ${((Date.now() - started) / 1000).toFixed(1)}s with ${summary.model}: ${summary.documents} documents (${summary.embedded} embedded, ${summary.skipped} unchanged, ${summary.removed} removed), ${summary.chunks} chunks.`,
  )
}

main()
  .catch((error) => {
    console.error('Ingest failed:', error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(() => closeDb())
