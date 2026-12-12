// GET /api/public/sites/{site}/content: the published website content, read by each site's cms-sync script before
// dev and build. Auth: "Authorization: Bearer <CMS_READ_KEY>" (constant-time compare). Only published values.
import { getPublishedContent } from '@/lib/cms/publish'
import { isSite } from '@/lib/cms/types'
import { safeEqual } from '@/lib/crypto'
import { bearerToken } from '@/lib/scopes'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const noStore = { 'Cache-Control': 'no-store' }

export async function GET(request: Request, { params }: { params: Promise<{ site: string }> }) {
  const key = process.env.CMS_READ_KEY ?? ''
  const provided = bearerToken(request.headers.get('authorization'))
  // An unset or short key never authorises anything.
  if (key.length < 16 || !provided || !safeEqual(provided, key)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: { ...noStore, 'WWW-Authenticate': 'Bearer realm="tarunspeaks-cms"' } })
  }
  const { site } = await params
  if (!isSite(site)) return Response.json({ error: 'Unknown site' }, { status: 404, headers: noStore })
  return Response.json(await getPublishedContent(site), { headers: noStore })
}
