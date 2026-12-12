// Read-only helpers for the agent screens (Agents, Approvals, Usage).
import { count, desc, eq, sql } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import type { BuiltinKey } from '@/lib/builtin/defaults'

// The letter on each built-in agent's tile, as in the approved mockup.
export const agentLetter: Record<BuiltinKey, string> = { triage: 'T', matcher: 'P', followup: 'F', keynote: 'K', factcheck: 'B', digest: 'D' }

// Pending approvals per built-in agent key.
export async function waitingByBuiltin(): Promise<Record<string, number>> {
  const rows = await getDb()
    .select({ key: schema.approvals.builtinKey, n: count() })
    .from(schema.approvals)
    .where(eq(schema.approvals.status, 'pending'))
    .groupBy(schema.approvals.builtinKey)
  return Object.fromEntries(rows.filter((r) => r.key).map((r) => [r.key as string, r.n]))
}

export type DailyCalls = { agent: string; day: string; calls: number; failed: number }

// Tool calls per agent per day (panel time zone) over the last `days` days, from the audit log.
export async function dailyToolCalls(days = 14): Promise<DailyCalls[]> {
  const tz = process.env.APP_TIMEZONE || 'Asia/Kolkata'
  return (await getDb().execute(sql`
    select agent_name as agent, to_char(date_trunc('day', created_at at time zone ${tz}), 'YYYY-MM-DD') as day,
           count(*)::int as calls, count(*) filter (where not ok)::int as failed
    from agent_audit where created_at >= now() - make_interval(days => ${days})
    group by 1, 2 order by 1, 2`)) as unknown as DailyCalls[]
}

export async function recentToolCalls(limit = 30) {
  return getDb().select().from(schema.agentAudit).orderBy(desc(schema.agentAudit.createdAt)).limit(limit)
}
