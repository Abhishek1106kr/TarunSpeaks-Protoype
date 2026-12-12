// When the built-in agents run on their own:
//  - on intake: Enquiry triage for every new lead; Keynote coordinator for portfolio invitations;
//  - on schedule: Follow-up daily at 09:00 IST, Weekly digest on Mondays at 09:00 IST.
// Schedules: in development an in-process timer (instrumentation.ts) calls runSchedule every five minutes.
// In production call POST /api/cron/agents (Authorization: Bearer CRON_SECRET), e.g. from a Vercel cron.
import { and, eq, gte } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { builtinAvailable, runBuiltin } from './runner'
import type { BuiltinKey } from './defaults'

const log = (key: string, error: unknown) => console.error(`Built-in agent ${key} failed:`, error instanceof Error ? error.message : error)

export function onIntake(leadId: string, source: string) {
  if (!builtinAvailable()) return
  void (async () => {
    await runBuiltin('triage', { trigger: 'intake', leadId }).catch((e) => log('triage', e))
    if (source === 'portfolio-invite') await runBuiltin('keynote', { trigger: 'intake', leadId }).catch((e) => log('keynote', e))
  })()
}

// India Standard Time has no daylight saving: UTC+5:30.
function istNow(now = new Date()) {
  const ist = new Date(now.getTime() + 330 * 60_000)
  return { day: ist.getUTCDay(), hour: ist.getUTCHours(), dateKey: ist.toISOString().slice(0, 10), startOfDayUtc: new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - 330 * 60_000) }
}

async function ranSince(key: BuiltinKey, since: Date) {
  const [row] = await getDb()
    .select({ id: schema.agentRuns.id })
    .from(schema.agentRuns)
    .where(and(eq(schema.agentRuns.agentKey, key), eq(schema.agentRuns.trigger, 'schedule'), gte(schema.agentRuns.startedAt, since)))
    .limit(1)
  return Boolean(row)
}

// Idempotent: safe to call as often as you like; each job runs at most once per day (or week).
export async function runSchedule(now = new Date()) {
  if (!builtinAvailable()) return { ran: [] as string[], skipped: 'ANTHROPIC_API_KEY is not set' }
  const ist = istNow(now)
  const ran: string[] = []
  if (ist.hour >= 9 && !(await ranSince('followup', ist.startOfDayUtc))) {
    await runBuiltin('followup', { trigger: 'schedule' }).catch((e) => log('followup', e))
    ran.push('followup')
  }
  if (ist.day === 1 && ist.hour >= 9 && !(await ranSince('digest', ist.startOfDayUtc))) {
    await runBuiltin('digest', { trigger: 'schedule' }).catch((e) => log('digest', e))
    ran.push('digest')
  }
  return { ran }
}
