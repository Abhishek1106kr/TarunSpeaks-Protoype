import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { History, Info } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { BuiltinFlag } from '@/components/BuiltinFlag'
import { FactCheckForm, RunNowForm } from '@/components/BuiltinControls'
import { Avatar, EmptyState, SectionHead } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { SHARED_RULES, builtinByKey, isBuiltinKey } from '@/lib/builtin/defaults'
import { MODEL, builtinAvailable, estimateCost, getBuiltinAgents, listRuns } from '@/lib/builtin/runner'
import { listLeads } from '@/lib/crm'
import { formatDateTime } from '@/lib/format'
import { agentLetter } from '@/lib/ui/agents'
import { Ago } from '@/lib/ui/time'
import { saveBuiltinPromptAction } from '../../actions'
import { RunTable, type RunRow } from './RunTable'

export const metadata: Metadata = { title: 'Agent' }

export default async function BuiltinAgentPage({ params }: { params: Promise<{ key: string }> }) {
  await requireAdmin()
  const { key } = await params
  if (!isBuiltinKey(key)) notFound()
  const def = builtinByKey[key]
  const [agents, runs, leads] = await Promise.all([getBuiltinAgents(), listRuns(key, 20), def.needsLead ? listLeads({ limit: 100 }) : Promise.resolve({ rows: [] })])
  const agent = agents.find((a) => a.key === key)!
  const available = builtinAvailable()
  const unavailable = !available ? 'Needs ANTHROPIC_API_KEY' : !agent.row.enabled ? 'Switched off' : null
  const rows: RunRow[] = runs.map((run) => {
    const cost = estimateCost(run.inputTokens, run.outputTokens)
    return {
      id: run.id,
      when: formatDateTime(run.startedAt),
      trigger: run.trigger,
      status: run.status,
      input: run.input,
      output: run.output,
      error: run.error,
      sources: run.sources,
      toolCalls: run.toolCalls,
      tokens: run.inputTokens + run.outputTokens,
      cost: cost !== null ? cost.toFixed(4) : null,
    }
  })

  return (
    <div className="page">
      <div className="page-head">
        <div className="ag-title">
          <Avatar name={agentLetter[key]} bot size="lg" />
          <div>
            <h1>{def.name}</h1>
            <p>{def.job}</p>
          </div>
        </div>
        <div className="actions">
          {def.writes ? <BuiltinFlag agentKey={key} agentName={def.name} field="needsApproval" value={agent.row.needsApproval} onLabel="Needs approval" offLabel="Writes directly" /> : null}
          <BuiltinFlag agentKey={key} agentName={def.name} field="enabled" value={agent.row.enabled} onLabel="On" offLabel="Off" />
        </div>
      </div>

      {!available ? (
        <p className="d3-quiet-note">
          <Info className="icon-sm" aria-hidden="true" />
          <span>
            <strong>Not running.</strong> With <code>ANTHROPIC_API_KEY</code> set, this agent runs on {MODEL()} with the tools listed here. Without it nothing runs and no output is shown.
          </span>
        </p>
      ) : null}

      <dl className="ag-meta ag-facts">
        <div>
          <dt>Runs</dt>
          <dd>{def.trigger}</dd>
        </div>
        <div>
          <dt>Writes</dt>
          <dd>{def.writes ? (agent.row.needsApproval ? 'Proposed in Approvals' : 'Applied directly') : 'None, read only'}</dd>
        </div>
        <div>
          <dt>Last run</dt>
          <dd>{agent.lastRun ? <Ago value={agent.lastRun.startedAt} /> : 'Never'}</dd>
        </div>
        <div>
          <dt>Tools</dt>
          <dd>{def.tools.join(', ')}</dd>
        </div>
      </dl>

      <div className="ag-detail">
        <div className="stack">
          <section className="d3-section" id="run" aria-labelledby="run-title">
            <SectionHead id="run-title" title="Run now" />
            <RunNowForm agentKey={key} needsLead={def.needsLead} leads={leads.rows.map((l) => ({ id: l.id, title: l.title }))} unavailable={unavailable} />
          </section>

          {key === 'factcheck' ? (
            <section className="d3-section" aria-labelledby="check-title">
              <SectionHead id="check-title" title="Check figures and voice" />
              <p className="meta">Works without the API: every figure must appear in the knowledge base, and dashes are flagged.</p>
              <FactCheckForm />
            </section>
          ) : null}

          <section className="d3-section" aria-labelledby="history-title">
            <SectionHead id="history-title" title="Run history" meta={runs.length ? `Latest ${runs.length}` : undefined} />
            {rows.length ? (
              <RunTable runs={rows} />
            ) : (
              <EmptyState icon={History} title="No runs yet" compact>
                {available ? 'Runs appear here with their input, output, sources and tool calls.' : 'Runs appear here once the API key is set and the agent has run.'}
              </EmptyState>
            )}
          </section>
        </div>

        <section className="d3-section" aria-labelledby="prompt-title">
          <SectionHead id="prompt-title" title="Instructions" />
          <ActionForm action={saveBuiltinPromptAction} submitLabel="Save prompt" reset={false}>
            <input type="hidden" name="key" value={key} />
            {key === 'followup' ? (
              <label className="field">
                <span>Days without activity before a lead counts as quiet</span>
                <input className="input" type="number" name="staleDays" min={1} max={60} defaultValue={Number(agent.row.settings.staleDays ?? 5)} />
              </label>
            ) : null}
            <label className="field">
              <span>System prompt</span>
              <textarea className="textarea prompt-area" name="prompt" rows={18} defaultValue={agent.row.systemPrompt} maxLength={8000} />
              <span className="hint">The shared rules below always come first and cannot be edited here.</span>
            </label>
          </ActionForm>
          <form
            action={async (formData: FormData) => {
              'use server'
              formData.set('reset', 'true')
              await saveBuiltinPromptAction({}, formData)
            }}
          >
            <input type="hidden" name="key" value={key} />
            <button type="submit" className="btn btn-ghost btn-tiny">
              Restore the default prompt
            </button>
          </form>
          <details className="disclosure">
            <summary className="ag-link">Shared rules for every agent</summary>
            <div className="code-block">
              <pre className="code">{SHARED_RULES}</pre>
            </div>
          </details>
          <p className="meta">
            <Link href="/agents">All agents</Link>
          </p>
        </section>
      </div>
    </div>
  )
}
