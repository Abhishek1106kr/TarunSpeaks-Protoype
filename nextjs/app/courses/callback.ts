'use server'

// "Questions before you pay?": a visitor leaves only a phone number; it goes to the admin Inbox with the
// course, the price they saw and any code they applied, so the team calls back with the context.
// Success is reported only when the admin accepted it (CONTACT_WEBHOOK_URL), never otherwise.

export type CallbackState = { status: 'idle' | 'sent' | 'error' | 'not-connected'; error?: string; field?: 'phone' }

const MIN_FILL_MS = 1500

export async function requestCallback(_prev: CallbackState, formData: FormData): Promise<CallbackState> {
  const phone = String(formData.get('phone') ?? '').trim()
  const name = String(formData.get('name') ?? '').trim().slice(0, 150)
  const question = String(formData.get('question') ?? '').trim().slice(0, 1000)
  const digits = phone.replace(/[^0-9]/g, '')
  if (!/^\+?[0-9 ()-]{8,20}$/.test(phone) || digits.length < 10 || digits.length > 15) {
    return { status: 'error', field: 'phone', error: 'Enter a mobile number with 10 digits, like 98765 43210.' }
  }
  // Bots fill the hidden field or submit instantly; they get a quiet "sent".
  const startedAt = Number(formData.get('started_at') ?? 0)
  if (String(formData.get('company_website') ?? '') || (startedAt && Date.now() - startedAt < MIN_FILL_MS)) return { status: 'sent' }

  const webhook = process.env.CONTACT_WEBHOOK_URL
  if (!webhook) return { status: 'not-connected' }
  const s = (k: string, max: number) => String(formData.get(k) ?? '').trim().slice(0, max)
  // An Indian 10-digit number gets +91, so the team can tap it to call.
  const normalised = digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : phone
  try {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'Callback request',
        phone: normalised,
        name,
        question,
        course: s('course', 200),
        price: s('price', 40),
        couponCode: s('coupon', 64),
        page: s('page', 300),
        submittedAt: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`Admin responded ${res.status}`)
    return { status: 'sent' }
  } catch (e) {
    console.error('Callback request failed', e instanceof Error ? e.message : e)
    return { status: 'error', error: 'That did not go through. Please try again, or call us on +91 97702 23646.' }
  }
}
