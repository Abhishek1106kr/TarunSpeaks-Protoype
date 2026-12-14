'use client'

import { useActionState, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import type { AuthState } from '../../app/auth/actions'

type Field = { name: 'name' | 'email' | 'password'; label: string; type?: string; autoComplete: string; hint?: string }
type Props = { action: (s: AuthState, f: FormData) => Promise<AuthState>; fields: Field[]; submit: string; next?: string; footer?: React.ReactNode }

// Shared form for sign-in, sign-up and password pages. Values persist after an error; the message is announced.
export function AuthForm({ action, fields, submit, next = '', footer }: Props) {
  const [state, run, pending] = useActionState(action, {})
  const [show, setShow] = useState(false)
  if (state.notice) {
    return <p role="status" className="rounded-[0.4rem] border border-brand-bright/60 bg-brand/10 p-5 text-[1.02rem]">{state.notice}</p>
  }
  return (
    <form action={run} className="grid gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      {fields.map((f) => {
        const isPw = f.type === 'password'
        return (
          <div key={f.name}>
            <label htmlFor={`auth-${f.name}`} className="block text-[0.95rem] font-semibold">{f.label}</label>
            {f.hint ? <p id={`auth-${f.name}-hint`} className="t-meta mt-1">{f.hint}</p> : null}
            <div className="relative mt-2">
              <input
                id={`auth-${f.name}`}
                name={f.name}
                type={isPw && show ? 'text' : f.type ?? 'text'}
                autoComplete={f.autoComplete}
                defaultValue={isPw ? undefined : state.values?.[f.name as 'name' | 'email'] ?? ''}
                key={isPw ? undefined : state.values?.[f.name as 'name' | 'email'] ?? ''}
                required
                aria-describedby={[f.hint ? `auth-${f.name}-hint` : '', state.error ? 'auth-error' : ''].filter(Boolean).join(' ') || undefined}
                className="h-12 w-full rounded-[0.3rem] border border-line bg-canvas px-4 pr-12 text-fg outline-none focus:border-brand-bright"
              />
              {isPw ? (
                <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-fg-2 hover:text-fg">
                  {show ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
                </button>
              ) : null}
            </div>
          </div>
        )
      })}
      {state.error ? <p id="auth-error" role="alert" className="rounded-[0.3rem] border border-red-400/50 bg-red-500/10 px-4 py-3 text-[0.95rem]">{state.error}</p> : null}
      <button type="submit" disabled={pending} className="inline-flex min-h-12 items-center justify-center rounded-[0.3rem] bg-brand px-6 font-semibold text-white transition-colors hover:bg-brand-bright disabled:opacity-60">
        {pending ? 'Please wait…' : submit}
      </button>
      {footer}
    </form>
  )
}
