// Development scheduler for the built-in agents: checks every five minutes whether the daily Follow-up or the
// Monday digest is due. Off when AGENT_SCHEDULER=off. In production use the cron route instead (see README).
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.AGENT_SCHEDULER === 'off') return
  if (process.env.NODE_ENV === 'production' && process.env.AGENT_SCHEDULER !== 'in-process') return
  const { runSchedule } = await import('./lib/builtin/triggers')
  const tick = () => runSchedule().catch((error) => console.error('Agent schedule failed:', error instanceof Error ? error.message : error))
  setInterval(tick, 5 * 60_000).unref?.()
}
