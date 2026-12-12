import { notifyPayment, verifyWebhookSignature } from '../../../../lib/razorpay'

// Razorpay webhook (Dashboard > Settings > Webhooks): URL https://<site>/api/payments/razorpay, event payment.captured,
// secret = RAZORPAY_WEBHOOK_SECRET. It records the payment even when the buyer closes the tab before the success screen.
export async function POST(request: Request) {
  const raw = await request.text()
  const signature = request.headers.get('x-razorpay-signature') ?? ''
  if (!verifyWebhookSignature(raw, signature)) return new Response('invalid signature', { status: 400 })

  type Payment = { id: string; order_id: string; amount: number; email?: string; contact?: string; notes?: Record<string, string> }
  const event = JSON.parse(raw) as { event?: string; payload?: { payment?: { entity?: Payment } } }
  const p = event.payload?.payment?.entity
  if (event.event === 'payment.captured' && p) {
    const n = p.notes ?? {}
    await notifyPayment({
      paymentId: p.id,
      orderId: p.order_id,
      amount: Math.round(p.amount / 100),
      name: n.name ?? '',
      email: n.email ?? p.email ?? '',
      phone: n.phone ?? p.contact ?? '',
      course: n.course ?? '',
      batch: n.batch ?? '',
      scholarshipOff: Number(n.scholarshipOff ?? 0),
      couponCode: n.couponCode ?? '',
      via: 'webhook',
    })
  }
  return Response.json({ ok: true })
}
