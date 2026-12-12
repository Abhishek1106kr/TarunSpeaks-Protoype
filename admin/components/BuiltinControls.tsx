'use client'

import { useRouter } from 'next/navigation'
import { useActionState, useEffect } from 'react'
import { Play } from 'lucide-react'
import { factCheckAction, runBuiltinAction, type FactState, type RunState } from '@/app/(app)/actions'
import { FormError, SubmitButton } from './ActionForm'
import { toast } from './Toaster'

type LeadOption = { id: string; title: string }

// Run now. Lead-based agents ask for a lead; others take optional notes. Disabled (with the reason) when unavailable.
export function RunNowForm({ agentKey, needsLead, leads, unavailable, compact = false, leadId }: { agentKey: string; needsLead: boolean; leads?: LeadOption[]; unavailable?: string | null; compact?: boolean; leadId?: string }) {
  const [state, action] = useActionState<RunState, FormData>(runBuiltinAction, {})
  const router = useRouter()
  useEffect(() => {
    if (state.ok) {
      toast(state.message ?? 'Run finished')
      router.refresh()
    }
  }, [state, router])
  return (
    <form action={action} className={compact ? 'form-actions' : 'form-stack'}>
      <input type="hidden" name="key" value={agentKey} />
      {leadId ? <input type="hidden" name="leadId" value={leadId} /> : null}
      {!compact && needsLead && !leadId ? (
        <label className="field">
          <span>Lead</span>
          <select className="select" name="leadId" required defaultValue="">
            <option value="" disabled>
              Choose a lead
            </option>
            {(leads ?? []).map((lead) => (
              <option key={lead.id} value={lead.id}>
                {lead.title}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {!compact ? (
        <label className="field">
          <span>{agentKey === 'factcheck' ? 'Draft to check' : 'Notes for this run (optional)'}</span>
          <textarea className="textarea" name="input" maxLength={8000} required={agentKey === 'factcheck'} />
        </label>
      ) : null}
      <div className="form-actions">
        {unavailable ? (
          <button type="button" className={compact ? 'btn btn-quiet btn-tiny' : 'btn btn-quiet'} disabled aria-disabled="true" title={unavailable}>
            <Play className="icon-sm" aria-hidden="true" />
            Run now
          </button>
        ) : (
          <SubmitButton className={compact ? 'btn btn-quiet btn-tiny' : 'btn btn-primary'} pendingLabel="Running">
            <Play className="icon-sm" aria-hidden="true" />
            Run now
          </SubmitButton>
        )}
        <FormError message={state.error} />
      </div>
    </form>
  )
}

// The figure and dash check runs without the Claude API; with a key the model review is added.
export function FactCheckForm() {
  const [state, action] = useActionState<FactState, FormData>(factCheckAction, {})
  return (
    <form action={action} className="form-stack">
      <label className="field">
        <span>Draft to check</span>
        <textarea className="textarea" name="input" required maxLength={8000} placeholder="Paste a proposal, a reply or a post." />
      </label>
      <div className="form-actions">
        <SubmitButton className="btn btn-quiet" pendingLabel="Checking">
          Check figures and voice
        </SubmitButton>
        <FormError message={state.error} />
      </div>
      {state.result ? (
        <div className="section-rule" aria-live="polite">
          <p>
            <span className="verdict" data-verdict={state.result.verdict}>
              {state.result.verdict === 'pass' ? 'Pass' : state.result.verdict === 'block' ? 'Blocked' : 'Revise'}
            </span>{' '}
            <span className="meta">{state.result.checkedFigures.length ? `Figures checked: ${state.result.checkedFigures.join(', ')}` : 'No figures found'}</span>
          </p>
          <ul className="ap-issues">
            {state.result.issues.map((issue, i) => (
              <li key={i}>
                <strong className="small">{issue.claim}</strong>
                <span className="small">{issue.problem}</span>
                {issue.suggestion ? <span className="meta">{issue.suggestion}</span> : null}
                {issue.source ? <span className="meta">Source: {issue.source}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </form>
  )
}
