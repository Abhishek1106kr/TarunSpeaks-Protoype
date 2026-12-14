'use client'

import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Phone, X } from 'lucide-react'
import { requestCallback, type CallbackState } from '../../app/courses/callback'
import { track } from '../../lib/analytics'

type Props = { course: string; courseName: string; price: string; coupon?: string; className?: string; label?: string }

const PHONE_DISPLAY = '+91 97702 23646'

// "Questions before you pay?": opens a small dialog that asks only for a mobile number. It is rendered into
// <body> (the trigger sits inside the checkout form, and forms cannot nest).
export function CallbackRequest({ course, courseName, price, coupon = '', className = '', label = 'Questions before you pay? Get a call back' }: Props) {
  const [open, setOpen] = useState(false)
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false)
  const [startedAt, setStartedAt] = useState(0)
  const [state, action, pending] = useActionState<CallbackState, FormData>(requestCallback, { status: 'idle' })
  const dialogRef = useRef<HTMLDialogElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const d = dialogRef.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      phoneRef.current?.focus()
    } else if (!open && d.open) d.close()
  }, [open, mounted])
  useEffect(() => {
    if (state.status === 'sent') track('callback_requested', { course })
    if (state.field === 'phone') phoneRef.current?.focus()
  }, [state, course])

  const dialog = (
    <dialog
      ref={dialogRef}
      onClose={() => setOpen(false)}
      onClick={(e) => e.target === dialogRef.current && setOpen(false)}
      aria-labelledby="cb-title"
      className="m-auto w-[min(92vw,26rem)] rounded-[0.5rem] bg-white p-0 text-ink shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-[2px]"
    >
      <div className="relative p-6 sm:p-7">
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute right-3 top-3 inline-flex size-10 items-center justify-center rounded-full text-ink-2 hover:bg-black/5">
          <X aria-hidden="true" className="size-5" />
        </button>
        {state.status === 'sent' ? (
          <div role="status" className="pr-8">
            <p id="cb-title" className="font-primary text-[1.3rem] font-semibold leading-tight">Thanks. The team will call you.</p>
            <p className="mt-3 text-[0.95rem] text-ink-2">We have your number and know you are looking at {courseName}. Your seat is not held until you pay.</p>
            <button type="button" onClick={() => setOpen(false)} className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-[0.3rem] bg-ink px-5 font-semibold text-white">Back to the course</button>
          </div>
        ) : (
          <form action={action} noValidate>
            <p id="cb-title" className="pr-8 font-primary text-[1.3rem] font-semibold leading-tight">Questions before you pay?</p>
            <p className="mt-2 text-[0.95rem] text-ink-2">Leave your mobile number and the TarunSpeaks team will call you about {courseName}.</p>
            <input type="hidden" name="course" value={courseName} />
            <input type="hidden" name="price" value={price} />
            <input type="hidden" name="coupon" value={coupon} />
            <input type="hidden" name="page" value={typeof window === 'undefined' ? '' : window.location.pathname + window.location.search} />
            <input type="hidden" name="started_at" value={startedAt} />
            <div aria-hidden="true" className="absolute left-[-9999px]">
              <label>Company website<input type="text" name="company_website" tabIndex={-1} autoComplete="off" /></label>
            </div>
            <label htmlFor="cb-phone" className="mt-5 block text-[0.9rem] font-semibold">Mobile number</label>
            <input
              ref={phoneRef}
              id="cb-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              placeholder="98765 43210"
              aria-invalid={state.field === 'phone' || undefined}
              aria-describedby={state.error ? 'cb-error' : undefined}
              className="mt-1.5 block min-h-12 w-full rounded-[0.3rem] border border-black/25 px-3.5 text-[1.05rem] outline-none focus:border-brand focus:ring-2 focus:ring-brand/30 aria-[invalid=true]:border-[#c62828]"
            />
            <details className="mt-3 text-[0.9rem]">
              <summary className="cursor-pointer text-ink-2 underline underline-offset-2">Add your name or a question (optional)</summary>
              <label htmlFor="cb-name" className="mt-3 block font-semibold">Name</label>
              <input id="cb-name" name="name" autoComplete="name" className="mt-1 block min-h-11 w-full rounded-[0.3rem] border border-black/25 px-3" />
              <label htmlFor="cb-q" className="mt-3 block font-semibold">Your question</label>
              <textarea id="cb-q" name="question" rows={2} maxLength={1000} className="mt-1 block w-full rounded-[0.3rem] border border-black/25 px-3 py-2" />
            </details>
            {state.error ? <p id="cb-error" role="alert" className="mt-3 text-[0.9rem] text-[#c62828]">{state.error}</p> : null}
            {state.status === 'not-connected' ? (
              <p role="alert" className="mt-3 text-[0.9rem] text-[#c62828]">
                Call-back requests are not switched on yet. Please call or WhatsApp us on <a className="underline" href={`tel:${PHONE_DISPLAY.replace(/\s/g, '')}`}>{PHONE_DISPLAY}</a>.
              </p>
            ) : null}
            <button type="submit" disabled={pending} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[0.3rem] bg-brand px-5 font-semibold text-white hover:bg-brand-bright disabled:opacity-70">
              <Phone aria-hidden="true" className="size-4" />{pending ? 'Sending' : 'Call me back'}
            </button>
            <p className="mt-3 text-center text-[0.78rem] text-ink-2">
              We use your number only to call about this course. <a href="/privacy-policy" target="_blank" rel="noopener" className="underline">Privacy policy</a>
            </p>
          </form>
        )}
      </div>
    </dialog>
  )

  return (
    <>
      <button type="button" onClick={() => { setStartedAt(Date.now()); setOpen(true) }} className={className}>
        {label}
      </button>
      {mounted ? createPortal(dialog, document.body) : null}
    </>
  )
}
