import type { Metadata } from 'next'
import Link from 'next/link'
import { Info, KeyRound } from 'lucide-react'
import { CodeBlock } from '@/components/CopyButton'
import { BuiltinFlag } from '@/components/BuiltinFlag'
import { RunNowForm } from '@/components/BuiltinControls'
import { Avatar, EmptyState, Flag, SectionHead } from '@/components/ui'
import { listAgents } from '@/lib/agents'
import { requireAdmin } from '@/lib/auth'
import { MODEL, builtinAvailable, getBuiltinAgents } from '@/lib/builtin/runner'
import { scopes, toolScopes } from '@/lib/scopes'
import { TOKEN_PLACEHOLDER, claudeCodeCommand, codexCommand, codexConfig, codexEnv, codexEnvPowerShell, mcpUrl } from '@/lib/setup'
import { agentLetter, waitingByBuiltin } from '@/lib/ui/agents'
import { Ago } from '@/lib/ui/time'
import { revokeAgentAction } from '../actions'
import { CreateAgentForm } from './CreateAgentForm'

export const metadata: Metadata = { title: 'Agents' }

export default async function AgentsPage() {
  await requireAdmin()
  const [connections, builtins, waiting] = await Promise.all([listAgents(), getBuiltinAgents(), waitingByBuiltin()])
  const available = builtinAvailable()
  const snippets = { claude: claudeCodeCommand(), codexCommand: codexCommand(), codexConfig: codexConfig(), codexEnv: codexEnv(), codexEnvPowerShell: codexEnvPowerShell(), placeholder: TOKEN_PLACEHOLDER }
  const onCount = builtins.filter((a) => a.row.enabled).length
  const active = connections.filter((c) => !c.revokedAt)

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Agents</h1>
          <p>Six built-in agents that read the knowledge base and the CRM, and connections for Claude Code or Codex. Changes they propose wait in Approvals.</p>
        </div>
      </div>

      {!available ? (
        <p className="d3-quiet-note">
          <Info className="icon-sm" aria-hidden="true" />
          <span>
            <strong>The built-in agents are not running.</strong> Add <code>ANTHROPIC_API_KEY</code> to this panel&apos;s environment and restart; they then run on {MODEL()}. Until then nothing runs and no output is shown. The fact checker&apos;s figure and dash check still works on its page.
          </span>
        </p>
      ) : null}

      <section className="d3-section" aria-labelledby="builtin-title">
        <SectionHead id="builtin-title" title="Your agents" meta={`${onCount} of ${builtins.length} on`} href="/approvals" linkLabel="Approvals" />
        <ul className="ag-grid">
          {builtins.map((agent) => {
            const n = waiting[agent.key] ?? 0
            const blocked = !available ? 'Needs ANTHROPIC_API_KEY' : !agent.row.enabled ? 'Switched off' : null
            return (
              <li key={agent.key} className="ag">
                <Avatar name={agentLetter[agent.key]} bot label={`${agent.name} agent`} />
                <div className="ag-head">
                  <h3>
                    <Link href={`/agents/${agent.key}`}>{agent.name}</Link>
                  </h3>
                  {n ? (
                    <Link href="/approvals">
                      <Flag tone="amber">{n} waiting</Flag>
                    </Link>
                  ) : null}
                  {agent.writes ? <BuiltinFlag agentKey={agent.key} agentName={agent.name} field="needsApproval" value={agent.row.needsApproval} onLabel="Needs approval" offLabel="Writes directly" /> : <Flag>Read only</Flag>}
                  <BuiltinFlag agentKey={agent.key} agentName={agent.name} field="enabled" value={agent.row.enabled} onLabel="On" offLabel="Off" />
                </div>
                <p className="ag-job">{agent.job}</p>
                <dl className="ag-meta">
                  <div>
                    <dt>Runs</dt>
                    <dd>{agent.trigger}</dd>
                  </div>
                  <div>
                    <dt>Last run</dt>
                    <dd>{agent.lastRun ? <><Ago value={agent.lastRun.startedAt} />, {agent.lastRun.status}</> : 'Never'}</dd>
                  </div>
                </dl>
                <div className="ag-foot">
                  {agent.needsLead ? (
                    <Link className="btn btn-quiet btn-tiny" href={`/agents/${agent.key}#run`}>
                      Run on a lead
                    </Link>
                  ) : (
                    <RunNowForm agentKey={agent.key} needsLead={false} compact unavailable={blocked} />
                  )}
                  <Link className="ag-link" href={`/agents/${agent.key}`}>
                    Prompt and history
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="d3-section" aria-labelledby="cx-title">
        <SectionHead id="cx-title" title="Connections" meta={`${active.length} active`} />
        <p className="meta">Let Claude Code or Codex use this CRM through MCP. Each connection gets its own token and scopes, and every call it makes is logged under Usage.</p>
        <div className="cx">
          <CreateAgentForm scopes={scopes} snippets={snippets} />
          <div className="cx-setup">
            <h3>Setup</h3>
            <p className="meta">
              MCP server, Streamable HTTP: <code>{mcpUrl()}</code>. Create a connection first: the commands then come with its token filled in.
            </p>
            <span className="code-label">Claude Code</span>
            <CodeBlock value={snippets.claude} label="Claude Code command" />
            <span className="code-label">Codex: add the server, or put the entry in ~/.codex/config.toml</span>
            <CodeBlock value={snippets.codexCommand} label="Codex command" />
            <CodeBlock value={snippets.codexConfig} label="Codex config.toml entry" />
            <span className="code-label">Tools and the scope each needs</span>
            <ul className="d3-chips">
              {Object.entries(toolScopes).map(([tool, scope]) => (
                <li key={tool} className="d3-chip">
                  <code>{tool}</code> {scope}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {connections.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Connection</th>
                  <th scope="col" className="hide-narrow">
                    Scopes
                  </th>
                  <th scope="col">Last used</th>
                  <th scope="col">
                    <span className="visually-hidden">Status</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {connections.map((c) => (
                  <tr key={c.id}>
                    <td>
                      {c.name}
                      <span className="cell-sub">
                        <code>{c.tokenPrefix}…</code>
                        {c.requireApproval ? ', writes need approval' : ''}
                      </span>
                    </td>
                    <td className="hide-narrow">
                      <span className="d3-chips">
                        {c.scopes.map((s) => (
                          <span key={s} className="d3-chip">
                            {s}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="nowrap">{c.lastUsedAt ? <Ago value={c.lastUsedAt} /> : <span className="meta">Never</span>}</td>
                    <td className="num">
                      {c.revokedAt ? (
                        <Flag>Revoked</Flag>
                      ) : (
                        <details className="disclosure">
                          <summary className="btn btn-ghost btn-tiny">Revoke</summary>
                          <form action={revokeAgentAction}>
                            <input type="hidden" name="agentId" value={c.id} />
                            <button type="submit" className="btn btn-danger btn-tiny" aria-label={`Confirm: revoke ${c.name}`}>
                              Confirm
                            </button>
                          </form>
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={KeyRound} title="No connections yet" compact>
            Create one above, then paste its command into Claude Code or Codex.
          </EmptyState>
        )}
      </section>
    </div>
  )
}
