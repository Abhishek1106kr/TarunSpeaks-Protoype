// POST /api/intake: the two sites' CONTACT_WEBHOOK_URL. Accepts their existing JSON payloads unchanged.
// Auth: "Authorization: Bearer <INTAKE_SECRET>", or "?key=<INTAKE_SECRET>" for senders that cannot set headers.
// The query form is weaker: the secret can end up in access logs and proxies, so prefer the header and rotate the
// secret if a URL with the key was ever shared.
import { onIntake } from '@/lib/builtin/triggers'
import { recordIntake } from '@/lib/crm'
import { emailEnquiryLater } from '@/lib/enquiry-notify'
import { safeEqual } from '@/lib/crypto'
import { mapIntake } from '@/lib/intake'
import { onEnquiryReceived } from '@/lib/push-triggers'
import { clientIp, rateLimit } from '@/lib/ratelimit'
import { bearerToken } from '@/lib/scopes'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Per client IP: 20 submissions a minute (in-memory, per process; see lib/ratelimit.ts).
const LIMIT = 20
const MAX_BODY_BYTES = 64 * 1024

export async function POST(request: Request) {
  const limit = rateLimit(`intake:${clientIp(request.headers)}`, LIMIT, 60_000)
  if (!limit.ok) return Response.json({ ok: false, error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } })

  const secret = process.env.INTAKE_SECRET
  if (!secret || secret.length < 16) {
    console.error('Intake rejected: INTAKE_SECRET is not set (or shorter than 16 characters)')
    return Response.json({ ok: false, error: 'Intake is not configured' }, { status: 503 })
  }
  const provided = bearerToken(request.headers.get('authorization')) ?? new URL(request.url).searchParams.get('key')
  if (!provided || !safeEqual(provided, secret)) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 })

  if (!(request.headers.get('content-type') ?? '').includes('application/json')) {
    return Response.json({ ok: false, error: 'Content-Type must be application/json' }, { status: 415 })
  }
  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) return Response.json({ ok: false, error: 'Payload too large' }, { status: 413 })

  let payload: unknown
  try {
    payload = JSON.parse(raw)
  } catch {
    return Response.json({ ok: false, error: 'Body is not valid JSON' }, { status: 400 })
  }

  const mapped = mapIntake(payload)
  if (!mapped.ok) return Response.json({ ok: false, error: mapped.error }, { status: 422 })

  try {
    const result = await recordIntake(mapped.value, payload)
    // A course payment delivered a second time (checkout confirmation and Razorpay webhook): already recorded.
    if (result.duplicate) return Response.json({ ok: true, source: mapped.value.source, duplicate: true }, { status: 200 })
    const payment = mapped.value.source === 'course-payment'
    // Built-in agents (triage, keynote) run in the background when the Claude API is configured; not for payments.
    if (result.leadCreated && !payment) onIntake(result.leadId, mapped.value.source)
    // Email the enquiry recipients after the response (Resend, or the Outbox without a key). Never fails the request.
    emailEnquiryLater({ mapped: mapped.value, payload, inboxItemId: result.inboxItemId, isNewLead: result.leadCreated })
    // Push to admins' devices after the response; a no-op when push is not set up.
    const contact = mapped.value.contact
    onEnquiryReceived(
      payment
        ? { inboxItemId: result.inboxItemId, title: 'New course payment', subject: [`${String(mapped.value.lead.details.amount)} from ${contact.name || contact.email}`, mapped.value.lead.interest].filter(Boolean).join(', '), from: '' }
        : { inboxItemId: result.inboxItemId, subject: mapped.value.lead.title, from: [contact.name, mapped.value.organisation].filter(Boolean).join(', ') || (mapped.value.source === 'callback-request' ? (contact.phone ?? '') : contact.email) },
    )
    return Response.json({ ok: true, source: mapped.value.source, ...result }, { status: result.leadCreated ? 201 : 200 })
  } catch (error) {
    console.error('Intake failed to save', error instanceof Error ? error.message : error)
    return Response.json({ ok: false, error: 'Could not save the submission' }, { status: 500 })
  }
}

export function GET() {
  return Response.json({ ok: false, error: 'Use POST' }, { status: 405, headers: { Allow: 'POST' } })
}
