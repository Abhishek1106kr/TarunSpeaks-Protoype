'use client'

import { useActionState, useEffect, useRef } from 'react'
import { useFormStatus } from 'react-dom'
import { CircleAlert } from 'lucide-react'
import { toast } from './Toaster'

export type ActionState = { ok?: boolean; error?: string; message?: string; at?: number }
export type FormAction = (state: ActionState, formData: FormData) => Promise<ActionState>

export function SubmitButton({ children, pendingLabel, className = 'btn btn-primary' }: { children: React.ReactNode; pendingLabel?: string; className?: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" className={className} disabled={pending} data-pending={pending} aria-disabled={pending}>
      {pending ? (pendingLabel ?? 'Saving') : children}
    </button>
  )
}

export function FormError({ message }: { message?: string }) {
  return (
    <p className="form-error" role="alert">
      {message ? (
        <>
          <CircleAlert className="icon-sm" aria-hidden="true" />
          {message}
        </>
      ) : null}
    </p>
  )
}

// A Server Action form with pending and error states; success is confirmed with a toast and the fields reset.
export function ActionForm({
  action,
  submitLabel,
  pendingLabel,
  className = 'form-stack',
  submitClassName,
  reset = true,
  children,
  extraActions,
}: {
  action: FormAction
  submitLabel: string
  pendingLabel?: string
  className?: string
  submitClassName?: string
  reset?: boolean
  children: React.ReactNode
  extraActions?: React.ReactNode
}) {
  const [state, formAction] = useActionState(action, {})
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (!state.ok) return
    if (reset) formRef.current?.reset()
    if (state.message) toast(state.message)
  }, [state, reset])
  return (
    <form ref={formRef} action={formAction} className={className}>
      {children}
      <div className="form-actions">
        <SubmitButton pendingLabel={pendingLabel} className={submitClassName}>
          {submitLabel}
        </SubmitButton>
        {extraActions}
        <FormError message={state.error} />
      </div>
    </form>
  )
}
