'use client'

import { useActionState } from 'react'
import { CircleAlert } from 'lucide-react'
import { reviewDecisionAction, type CmsActionState } from '@/lib/actions/cms'
import s from './review.module.css'

export function ReviewForm({ changeId, token }: { changeId: string; token: string }) {
  const [state, action, pending] = useActionState<CmsActionState, FormData>(reviewDecisionAction, {})
  if (state.ok) {
    return (
      <p className={s.done} role="status">
        {state.message}
      </p>
    )
  }
  return (
    <form action={action} className="form-stack">
      {state.error ? (
        <p className="alert" role="alert">
          <CircleAlert className="icon" aria-hidden="true" />
          {state.error}
        </p>
      ) : null}
      <input type="hidden" name="changeId" value={changeId} />
      <input type="hidden" name="token" value={token} />
      <label className="field">
        <span>Reason, if you reject (optional)</span>
        <textarea className="textarea" name="reason" maxLength={1000} rows={3} />
      </label>
      <div className={s.actions}>
        <button type="submit" name="decision" value="approve" className="btn btn-primary" disabled={pending}>
          {pending ? 'Working' : 'Approve and publish'}
        </button>
        <button type="submit" name="decision" value="reject" className="btn btn-quiet" disabled={pending}>
          Reject
        </button>
      </div>
    </form>
  )
}
