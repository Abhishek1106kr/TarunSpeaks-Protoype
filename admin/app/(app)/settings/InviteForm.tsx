'use client'

import { useActionState, useEffect, useRef } from 'react'
import { FormError, SubmitButton } from '@/components/ActionForm'
import { CodeBlock } from '@/components/CopyButton'
import { createInviteAction, type InviteState } from '@/lib/actions/invites'

// Creates a one-time setup link. The link is shown here once and never again.
export function InviteForm() {
  const [state, action] = useActionState<InviteState, FormData>(createInviteAction, {})
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (state.ok) formRef.current?.reset()
  }, [state])
  return (
    <div className="d3-section">
      <form ref={formRef} action={action} className="st-form">
        <label className="field">
          <span>Name</span>
          <input className="input" name="name" required maxLength={100} autoComplete="off" />
        </label>
        <label className="field">
          <span>Email</span>
          <input className="input" name="email" type="email" required maxLength={200} autoComplete="off" />
        </label>
        <label className="field wide">
          <span>Role</span>
          <select className="select" name="role" defaultValue="staff">
            <option value="staff">Staff: CRM and knowledge</option>
            <option value="admin">Admin: also agents, approvals, settings and re-index</option>
          </select>
        </label>
        <div className="form-actions">
          <SubmitButton pendingLabel="Creating link">Create setup link</SubmitButton>
          <FormError message={state.error} />
        </div>
      </form>
      {state.ok && state.url ? (
        <div className="cx-token" aria-live="polite">
          <p className="small">{state.message}</p>
          <CodeBlock value={state.url} label="One-time setup link" />
        </div>
      ) : null}
    </div>
  )
}
