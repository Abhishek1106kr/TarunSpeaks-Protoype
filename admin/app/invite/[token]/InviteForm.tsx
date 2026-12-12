'use client'

import { useActionState, useState } from 'react'
import { CircleAlert, Eye, EyeOff } from 'lucide-react'
import { SubmitButton } from '@/components/ActionForm'
import { acceptInviteAction, type InviteState } from '@/lib/actions/invites'

export function InviteForm({ token }: { token: string }) {
  const [state, action] = useActionState<InviteState, FormData>(acceptInviteAction, {})
  const [show, setShow] = useState(false)
  const invalid = Boolean(state.error)
  return (
    <form action={action} className="form-stack">
      {state.error ? (
        <p className="alert" role="alert" id="invite-error">
          <CircleAlert className="icon" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
      <input type="hidden" name="token" value={token} />
      <div className="field">
        <label htmlFor="password">New password</label>
        <div className="input-wrap">
          <input className="input" id="password" type={show ? 'text' : 'password'} name="password" autoComplete="new-password" required minLength={12} maxLength={200} aria-invalid={invalid} aria-describedby={invalid ? 'invite-error password-hint' : 'password-hint'} />
          <button type="button" className="btn btn-ghost reveal" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff className="icon-sm" aria-hidden="true" /> : <Eye className="icon-sm" aria-hidden="true" />}
            {show ? 'Hide' : 'Show'}
          </button>
        </div>
        <span className="hint" id="password-hint">
          At least 12 characters.
        </span>
      </div>
      <label className="field">
        <span>Confirm the password</span>
        <input className="input" type={show ? 'text' : 'password'} name="confirm" autoComplete="new-password" required minLength={12} maxLength={200} aria-invalid={invalid} />
      </label>
      <SubmitButton pendingLabel="Setting up">Set password and sign in</SubmitButton>
    </form>
  )
}
