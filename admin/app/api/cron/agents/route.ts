// Production trigger for the scheduled built-in agents. Vercel cron sends "Authorization: Bearer <CRON_SECRET>".
// Call it hourly; runSchedule decides what is due (Follow-up daily 09:00 IST, digest Mondays 09:00 IST).
import { runSchedule } from '@/lib/builtin/triggers'
import { safeEqual } from '@/lib/crypto'
import { bearerToken } from '@/lib/scopes'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

async function handle(request: Request) {
  const secret = process.env.CRON_SECRET
  const token = bearerToken(request.headers.get('authorization'))
  if (!secret || secret.length < 16 || !token || !safeEqual(token, secret)) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 })
  return Response.json({ ok: true, ...(await runSchedule()) })
}

export const GET = handle
export const POST = handle
