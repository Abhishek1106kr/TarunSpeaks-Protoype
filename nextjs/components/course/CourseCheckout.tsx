'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Check, Lock } from 'lucide-react'
import { confirmPayment, startPayment } from '../../app/courses/enrol/actions'
import { applyCoupon } from '../../app/courses/personal-branding/actions'
import { track as trackEvent } from '../../lib/analytics'
import { browserClient } from '../../lib/supabase/client'
import { useMotionAllowed } from '../../lib/useMotionAllowed'
import { CallbackRequest } from './CallbackRequest'
import { useCheckoutTracking } from './useCheckoutTracking'

// Published policies (also in the site footer). The checkout links to them rather than restating terms.

export type Plan = { id: string; name: string; price: string; was: string; badge: string; summary: string; topmate: string }
type Applied = { code: string; plan: string; off: number; total: number; label: string; href: string }
type Props = { course: string; courseName: string; plans: Plan[]; onsite: boolean; initialPlan?: string; initial: Applied | null; initialError?: string; initialCode?: string; askHref?: string /* unused: the call-back pop-up replaced the link */ }

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
type RazorpayCheckout = { open: () => void; on: (event: string, cb: (e: { error?: { description?: string } }) => void) => void }
declare global {
  interface Window { Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckout }
}
const loadCheckout = () =>
  window.Razorpay
    ? Promise.resolve(true)
    : new Promise<boolean>((resolve) => {
        const s = document.createElement('script')
        s.src = 'https://checkout.razorpay.com/v1/checkout.js'
        s.onload = () => resolve(true)
        s.onerror = () => resolve(false)
        document.body.appendChild(s)
      })

const rupees = (v: string) => Number(v.replace(/[^0-9]/g, ''))
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`
const COUNTRIES = [['+91', 'India'], ['+971', 'UAE'], ['+1', 'USA / Canada'], ['+44', 'UK'], ['+65', 'Singapore'], ['+61', 'Australia']]

// Checkout panel: plan, your details, a discount code and the order summary, then payment. The server decides the
// amount (app/courses/enrol/actions.ts); this panel only shows it. Without Razorpay keys, payment goes to Topmate.
export function CourseCheckout({ course, courseName, plans, onsite, initialPlan, initial, initialError = '', initialCode = '' }: Props) {
  const [planId, setPlanId] = useState(initial?.plan ?? initialPlan ?? plans[0].id)
  const [applied, setApplied] = useState<Applied | null>(initial)
  const [code, setCode] = useState(initial?.code ?? initialCode)
  const [codeMsg, setCodeMsg] = useState(initialError)
  const [who, setWho] = useState({ name: '', email: '' })
  const [error, setError] = useState<{ message: string; field?: string } | null>(null)
  const [paid, setPaid] = useState('')
  const [checking, startCheck] = useTransition()
  const [paying, startPay] = useTransition()
  const plan = plans.find((p) => p.id === planId) ?? plans[0]
  const coupon = applied && applied.plan === plan.id ? applied : null
  const total = coupon ? coupon.total : rupees(plan.price)
  const motionAllowed = useMotionAllowed()
  const formRef = useRef<HTMLFormElement>(null)
  const funnel = useCheckoutTracking({ course, plan: plan.id, destination: onsite ? 'razorpay' : 'topmate', coupon: coupon ? 'yes' : 'no' })

  // Move focus to the field the server rejected, so the fix is one keystroke away.
  useEffect(() => {
    if (error?.field) formRef.current?.querySelector<HTMLElement>(`[name="${error.field === 'code' ? 'codeInput' : error.field}"]`)?.focus()
  }, [error])

  // Signed-in visitors get their name and email filled in.
  useEffect(() => {
    browserClient()?.auth.getUser().then(({ data }) => {
      const u = data.user
      if (u) setWho({ name: (u.user_metadata?.full_name as string) ?? (u.user_metadata?.name as string) ?? '', email: u.email ?? '' })
    })
  }, [])

  const choosePlan = (id: string) => {
    setPlanId(id)
    if (applied && applied.plan !== id) {
      setCodeMsg(`${applied.code} works on the ${plans.find((p) => p.id === applied.plan)?.name} plan only.`)
      setApplied(null)
    }
  }
  const apply = () =>
    startCheck(async () => {
      const email = formRef.current?.querySelector<HTMLInputElement>('[name="email"]')?.value ?? ''
      const r = await applyCoupon(code, plan.id, email)
      if (r.ok) {
        setApplied(r)
        setCodeMsg('')
        trackEvent('coupon_applied', { code: r.code, course, plan: plan.id })
      } else {
        setApplied(null)
        setCodeMsg(r.message)
      }
    })

  const pay = (form: FormData) =>
    startPay(async () => {
      setError(null)
      form.set('phone', `${form.get('cc')} ${form.get('phone')}`.trim())
      trackEvent('checkout_started', { course, plan: plan.id, destination: 'razorpay', value: total, coupon: coupon ? 'yes' : 'no' })
      const started = await startPayment(form)
      if (!started.ok) {
        funnel.failed(started.field ? `invalid_${started.field}` : 'order_not_created')
        return setError({ message: started.error, field: started.field })
      }
      if (!(await loadCheckout()) || !window.Razorpay) {
        funnel.failed('checkout_script')
        return setError({ message: 'The payment window could not load. Check your connection and try again.' })
      }
      const amount = Math.round(started.amount / 100)
      const rz = new window.Razorpay({
        key: started.keyId,
        order_id: started.orderId,
        amount: started.amount,
        currency: 'INR',
        name: 'TarunSpeaks',
        description: started.couponLabel ? `${started.description} (${started.couponLabel})` : started.description,
        prefill: { name: started.name, email: started.email, contact: started.phone },
        theme: { color: '#1526b4' },
        handler: (r: RazorpayResponse) =>
          startPay(async () => {
            const done = await confirmPayment({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature })
            if (done.ok) {
              funnel.paid(amount)
              setPaid(done.paymentId)
            } else {
              funnel.failed('not_verified')
              setError({ message: done.error })
            }
          }),
        modal: {
          ondismiss: () => {
            funnel.dismissed()
            setError({ message: 'Payment cancelled. Nothing was charged. You can try again whenever you are ready.' })
          },
        },
      })
      rz.on('payment.failed', (e) => {
        funnel.failed(e.error?.description || 'payment_failed')
        setError({ message: e.error?.description || 'The payment did not go through. Nothing was charged; please try again.' })
      })
      funnel.opened()
      rz.open()
    })

  if (paid) {
    return (
      <div role="status" className="p-6 sm:p-8">
        <h3 className="font-primary text-[1.5rem] font-semibold">Payment received. Your seat is booked.</h3>
        <p className="mt-3 text-ink-2">Razorpay has emailed your receipt. The team will send your joining details before day one.</p>
        <p className="t-meta mt-4">Payment ID: <span className="nums text-ink">{paid}</span></p>
      </div>
    )
  }

  const input = 'h-12 w-full rounded-[0.3rem] border border-ink/25 bg-white px-4 text-ink outline-none focus:border-brand-bright aria-[invalid]:border-red-500'
  const label = 'block text-[0.92rem] font-semibold'
  const bad = (f: string) => error?.field === f || undefined

  return (
    <form ref={formRef} action={pay} onFocusCapture={funnel.engaged} className="grid gap-0" noValidate>
      <input type="hidden" name="course" value={course} />
      <input type="hidden" name="plan" value={plan.id} />
      <input type="hidden" name="code" value={coupon?.code ?? ''} />

      <fieldset className="grid gap-3 p-6 pb-5 sm:px-8">
        <legend className="mb-3 font-primary text-[1.15rem] font-semibold">{courseName}</legend>
        {plans.length === 1 ? (
          <div className="flex items-start justify-between gap-4 rounded-[0.4rem] border-2 border-brand bg-brand/5 p-4">
            <span className="min-w-0">{plan.badge ? <span className="mb-1 inline-block rounded-full bg-[#ffb020] px-2 py-0.5 text-[0.72rem] font-bold uppercase tracking-wide text-ink">{plan.badge}</span> : null}<span className="block text-[0.9rem] text-ink-2">{plan.summary}</span></span>
            <span className="shrink-0 text-right"><span className="nums block font-semibold">{plan.price}</span>{plan.was ? <span className="nums block text-[0.85rem] text-ink-2 line-through decoration-[#e5484d]">{plan.was}</span> : null}</span>
          </div>
        ) : null}
        {plans.length > 1 && plans.map((p) => {
          const on = p.id === plan.id
          return (
            <label key={p.id} className={`relative flex cursor-pointer gap-3 rounded-[0.4rem] border-2 p-4 transition-colors ${on ? 'border-brand bg-brand/5' : 'border-ink/15 hover:border-ink/35'}`}>
              <input type="radio" name="planChoice" value={p.id} checked={on} onChange={() => choosePlan(p.id)} className="mt-1 size-4 accent-[#1526b4]" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 font-semibold">{p.name}{p.badge ? <span className="rounded-full bg-[#ffb020] px-2 py-0.5 text-[0.72rem] font-bold uppercase tracking-wide text-ink">{p.badge}</span> : null}</span>
                <span className="mt-0.5 block text-[0.88rem] text-ink-2">{p.summary}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="nums block font-semibold">{p.price}</span>
                {p.was ? <span className="nums block text-[0.85rem] text-ink-2 line-through decoration-[#e5484d]">{p.was}</span> : null}
              </span>
            </label>
          )
        })}
      </fieldset>

      <div className="grid gap-4 border-t border-paper-line p-6 sm:px-8">
        {onsite ? (<>
        <div>
          <label htmlFor="co-name" className={label}>Name</label>
          <input id="co-name" name="name" autoComplete="name" enterKeyHint="next" required defaultValue={who.name} key={`n-${who.name}`} aria-invalid={bad('name')} className={`mt-1.5 ${input}`} />
        </div>
        <div>
          <label htmlFor="co-email" className={label}>Email</label>
          <input id="co-email" name="email" type="email" inputMode="email" autoComplete="email" enterKeyHint="next" required defaultValue={who.email} key={`e-${who.email}`} aria-invalid={bad('email')} aria-describedby="co-email-hint" className={`mt-1.5 ${input}`} />
          <p id="co-email-hint" className="mt-1 text-[0.82rem] text-ink-2">Your receipt and joining details go here.</p>
        </div>
        <div>
          <label htmlFor="co-phone" className={label}>Phone number</label>
          <div className="mt-1.5 flex gap-2">
            <select name="cc" aria-label="Country code" defaultValue="+91" className="h-12 rounded-[0.3rem] border border-ink/25 bg-white px-2 text-ink">
              {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n} {c}</option>)}
            </select>
            <input id="co-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" required aria-invalid={bad('phone')} className={`min-w-0 flex-1 ${input}`} placeholder="98765 43210" />
          </div>
          <label className="mt-2 flex min-h-11 items-center gap-2 text-[0.9rem]"><input type="checkbox" name="updates" defaultChecked className="size-4 accent-[#1526b4]" />Send my joining details on WhatsApp too</label>
        </div>
        </>) : null}
        <div>
          <label htmlFor="co-code" className={label}>Discount code</label>
          <div className="mt-1.5 flex gap-2">
            <input id="co-code" name="codeInput" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (code.trim()) apply() } }} autoComplete="off" spellCheck={false} aria-invalid={codeMsg ? true : undefined} aria-describedby="co-code-msg" className={`nums uppercase tracking-wide ${input}`} placeholder="Have a code?" />
            <button type="button" onClick={apply} disabled={checking || !code.trim()} className="h-12 shrink-0 rounded-[0.3rem] border border-ink/40 px-5 font-semibold text-ink hover:bg-ink hover:text-paper disabled:opacity-40">{checking ? 'Checking…' : 'Apply'}</button>
          </div>
          <p id="co-code-msg" aria-live="polite" className="mt-1.5 min-h-5 text-[0.9rem]">
            {codeMsg ? <span className="text-[#c62828]">{codeMsg}</span> : coupon ? <span className="inline-flex items-center gap-1.5 text-[#1b7f45]"><Check aria-hidden="true" className="size-4" />{coupon.code} applied: {coupon.label}</span> : null}
          </p>
        </div>
      </div>

      <div className="border-t border-paper-line bg-ink/[0.03] p-6 sm:px-8">
        <h3 className="font-semibold">Order summary</h3>
        <dl className="mt-3 grid gap-2 text-[0.95rem]">
          <div className="flex justify-between gap-4"><dt>1 × {plan.name}</dt><dd className="nums">{plan.was ? <span className="mr-2 text-ink-2 line-through decoration-[#e5484d]">{plan.was}</span> : null}{plan.price}</dd></div>
          {coupon ? <div className="flex justify-between gap-4"><dt>Coupon {coupon.code}</dt><dd className="nums text-[#1b7f45]">−{inr(coupon.off)}</dd></div> : null}
          <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-paper-line pt-3"><dt className="font-semibold">Total</dt><dd className="nums relative overflow-hidden font-primary text-[1.8rem] font-semibold">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={total} className="block" initial={motionAllowed ? { y: '60%', opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} exit={motionAllowed ? { y: '-60%', opacity: 0 } : undefined} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>{inr(total)}</motion.span>
            </AnimatePresence>
          </dd></div>
        </dl>
        <p className="mt-1 flex flex-wrap justify-between gap-2 text-[0.82rem] text-ink-2"><span>{onsite ? 'No platform fee on this site.' : 'Topmate may add its platform fee at checkout.'}</span>{plan.was ? <span className="font-semibold text-[#1b7f45]">You save {inr(rupees(plan.was) - total)}</span> : null}</p>

        {error ? <p role="alert" className="mt-4 rounded-[0.3rem] border border-red-400/60 bg-red-500/10 px-4 py-3 text-[0.95rem]">{error.message}</p> : null}

        {onsite ? (
          <button type="submit" disabled={paying} className="mt-5 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-[0.3rem] bg-brand px-6 text-[1.05rem] font-semibold text-white transition-colors hover:bg-brand-bright disabled:opacity-60">
            <Lock aria-hidden="true" className="size-4" />{paying ? 'Opening secure payment…' : `Pay ${inr(total)}`}
          </button>
        ) : (
          <a href={coupon ? coupon.href : `${plan.topmate}`} target="_blank" rel="noopener" onClick={() => trackEvent('checkout_started', { course, plan: plan.id, destination: 'topmate', value: total, coupon: coupon ? 'yes' : 'no' })} className="mt-5 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-[0.3rem] bg-brand px-6 text-[1.05rem] font-semibold text-white transition-colors hover:bg-brand-bright">
            Pay {inr(total)} on Topmate<ArrowUpRight aria-hidden="true" className="size-5" />
          </a>
        )}
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[0.82rem] text-ink-2">
          <Lock aria-hidden="true" className="size-3.5" />{onsite ? 'Secured by Razorpay: UPI, cards, net banking, EMI.' : 'Secure checkout on Topmate, Tarun’s booking page. It asks for your name, email and phone, and opens in a new tab.'}
        </p>
        <p className="mt-3 text-center text-[0.8rem] text-ink-2">
          By paying you agree to the <a href="/terms" target="_blank" rel="noopener" className="underline underline-offset-2">Terms</a> and <a href="/refund-policy" target="_blank" rel="noopener" className="underline underline-offset-2">Refund policy</a>.
        </p>
        <p className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[0.85rem]">
          <a href="/refund-policy" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center underline decoration-ink/30 underline-offset-4 hover:decoration-ink">Refund policy</a>
          <CallbackRequest
            course={course}
            courseName={plans.length > 1 ? `${courseName} (${plan.name})` : courseName}
            price={inr(total)}
            coupon={coupon?.code ?? ''}
            className="inline-flex min-h-11 items-center underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
          />
        </p>
      </div>
    </form>
  )
}
