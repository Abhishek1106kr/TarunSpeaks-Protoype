'use client'

import { useActionState, useEffect, useRef } from 'react'
import { FormError, SubmitButton } from '@/components/ActionForm'
import { CodeBlock } from '@/components/CopyButton'
import { createAgentAction, type CreateAgentState } from '../actions'

type Scope = { value: string; label: string }
type Snippets = { claude: string; codexCommand: string; codexConfig: string; codexEnv: string; codexEnvPowerShell: string; placeholder: string }

export function CreateAgentForm({ scopes, snippets }: { scopes: readonly Scope[]; snippets: Snippets }) {
  const [state, action] = useActionState<CreateAgentState, FormData>(createAgentAction, {})
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (state.ok) formRef.current?.reset()
  }, [state])
  const fill = (text: string) => (state.token ? text.replace(snippets.placeholder, state.token) : text)

  return (
    <div className="cx-form">
      <form ref={formRef} action={action} className="form-stack">
        <h3 className="small">Create a connection</h3>
        <label className="field">
          <span>Name</span>
          <input className="input" name="name" required maxLength={80} placeholder="Claude Code, Tarun's laptop" />
        </label>
        <fieldset className="cx-scopes">
          <legend>Scopes</legend>
          {scopes.map((scope) => (
            <label className="check" key={scope.value}>
              <input type="checkbox" name="scopes" value={scope.value} defaultChecked={scope.value !== 'crm:write'} />
              <span>
                <code>{scope.value}</code> {scope.label}
              </span>
            </label>
          ))}
        </fieldset>
        <label className="check">
          <input type="checkbox" name="requireApproval" defaultChecked />
          <span>Its writes wait in Approvals until someone on the team approves them</span>
        </label>
        <div className="form-actions">
          <SubmitButton pendingLabel="Creating">Create connection</SubmitButton>
          <FormError message={state.error} />
        </div>
      </form>

      {state.token ? (
        <div className="cx-token" aria-live="polite">
          <p className="small">
            Token for <strong>{state.agentName}</strong>. Copy it now: it is shown once and only its hash is stored.
          </p>
          <CodeBlock value={state.token} label="Connection token" />
          <span className="code-label">Claude Code, with the token filled in</span>
          <CodeBlock value={fill(snippets.claude)} label="Claude Code command" />
          <span className="code-label">Codex: add the server, then set the token where Codex runs</span>
          <CodeBlock value={snippets.codexCommand} label="Codex command" />
          <CodeBlock value={fill(snippets.codexEnv)} label="Token for Git Bash" />
          <CodeBlock value={fill(snippets.codexEnvPowerShell)} label="Token for PowerShell" />
        </div>
      ) : null}
    </div>
  )
}
