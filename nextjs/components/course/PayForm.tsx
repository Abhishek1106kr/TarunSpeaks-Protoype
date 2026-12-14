'use client'

import { useState, useTransition } from 'react'
import { confirmPayment, startPayment } from '../../app/courses/enrol/actions'
import { track } from '../../lib/analytics'
import { Button } from '../ui/Button'
import { useCheckoutTracking } from './useCheckoutTracking'

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
type RazorpayCheckout = { open: () => void; on: (event: string, cb: (e: { error?: { description?: string } }) => void) => void }
declare global {
  interface Window { Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckout }
}

function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true)
  return new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

type Status = { kind: 'idle' } | { kind: 'error'; message: string; field?: string } | { kind: 'paid'; paymentId: string }

type Props = { course?: string; initialCode?: string; hideCode?: boolean; payLabel?: string; tone?: 'dark' | 'paper' }

// On-site checkout. `course` picks the fee on the server; with hideCode the code comes from the coupon box above.
export function PayForm({ course = 'rmdm', initialCode = '', hideCode = false, payLabel = 'Continue to secure payment', tone = 'dark' }: Props) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [pending, startTransition] = useTransition()
  const funnel = useCheckoutTracking({ course, plan: '', destination: 'razorpay' })

  if (status.kind === 'paid') {
    return (
      <div role="status" className="rounded-[0.4rem] border border-brand-bright bg-canvas-2 p-6">
        <h2 className="font-primary text-[1.4rem] font-semibold">Payment received. Your seat is booked.</h2>
        <p className="mt-3 text-fg-2">Razorpay has emailed your receipt. The team will be in touch with your onboarding details before day one.</p>
        <p className="t-meta mt-4">Payment ID: <span className="nums text-fg">{status.paymentId}</span></p>
      </div>
    )
  }

  const submit = (form: FormData) =>
    startTransition(async () => {
      setStatus({ kind: 'idle' })
      track('checkout_started', { course, destination: 'razorpay', coupon: form.get('code') ? 'yes' : 'no' })
      const started = await startPayment(form)
      if (!started.ok) {
        funnel.failed(started.field ? `invalid_${started.field}` : 'order_not_created')
        return setStatus({ kind: 'error', message: started.error, field: started.field })
      }
      const amount = Math.round(started.amount / 100)
      if (!(await loadCheckout()) || !window.Razorpay) {
        funnel.failed('checkout_script')
        return setStatus({ kind: 'error', message: 'The payment window could not load. Check your connection and try again.' })
      }
      const checkout = new window.Razorpay({
        key: started.keyId,
        order_id: started.orderId,
        amount: started.amount,
        currency: 'INR',
        name: 'TarunSpeaks',
        description: started.description,
        prefill: { name: started.name, email: started.email, contact: started.phone },
        notes: { name: started.name, email: started.email, phone: started.phone },
        ...(started.couponLabel ? { description: `${started.description} (${started.couponLabel})` } : {}),
        theme: { color: '#1526b4' },
        handler: (r: RazorpayResponse) =>
          startTransition(async () => {
            const done = await confirmPayment({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature })
            if (done.ok) funnel.paid(amount)
            else funnel.failed('not_verified')
            setStatus(done.ok ? { kind: 'paid', paymentId: done.paymentId } : { kind: 'error', message: done.error })
          }),
        modal: {
          ondismiss: () => {
            funnel.dismissed()
            setStatus({ kind: 'error', message: 'Payment cancelled. Nothing was charged. You can try again whenever you are ready.' })
          },
        },
      })
      checkout.on('payment.failed', (e) => {
        funnel.failed(e.error?.description || 'payment_failed')
        setStatus({ kind: 'error', message: e.error?.description || 'The payment did not go through. Nothing was charged; please try again.' })
      })
      funnel.opened()
      checkout.open()
    })

  const err = status.kind === 'error' ? status : null
  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, hint?: string) => (
    <div>
      <label htmlFor={`pay-${name}`} className="block text-[0.95rem] font-semibold">{label}</label>
      {hint ? <p id={`pay-${name}-hint`} className="t-meta mt-1">{hint}</p> : null}
      <input
        id={`pay-${name}`}
        name={name}
        aria-invalid={err?.field === name || undefined}
        aria-describedby={[hint ? `pay-${name}-hint` : '', err?.field === name ? 'pay-error' : ''].filter(Boolean).join(' ') || undefined}
        className={`mt-2 h-12 w-full rounded-[0.3rem] border px-4 outline-none focus:border-brand-bright aria-[invalid]:border-red-400 ${tone === 'paper' ? 'border-ink/25 bg-white text-ink' : 'border-line bg-canvas text-fg'}`}
        {...props}
      />
    </div>
  )

  return (
    <form action={submit} onFocusCapture={funnel.engaged} className="grid gap-5" noValidate>
      {field('name', 'Full name', { autoComplete: 'name', required: true })}
      {field('email', 'Email', { type: 'email', autoComplete: 'email', required: true }, 'Your receipt and onboarding details go here.')}
      {field('phone', 'Phone', { type: 'tel', autoComplete: 'tel', required: true })}
      <input type="hidden" name="course" value={course} />
      {hideCode ? <input type="hidden" name="code" value={initialCode} /> : field('code', 'Scholarship or coupon code (optional)', { autoComplete: 'off', autoCapitalize: 'characters', defaultValue: initialCode }, 'If the team sent you a code, enter it with the email it was sent to. The discount is applied before you pay.')}
      {err ? <p id="pay-error" role="alert" className="rounded-[0.3rem] border border-red-400/50 bg-red-500/10 px-4 py-3 text-[0.95rem]">{err.message}</p> : null}
      <Button type="submit" size="lg" arrow disabled={pending} track="course-pay">{pending ? 'Opening secure payment…' : payLabel}</Button>
      <p className="t-meta">Payments are processed by Razorpay: UPI, cards, net banking, wallets and card EMI. TarunSpeaks never sees your card details.</p>
    </form>
  )
}
