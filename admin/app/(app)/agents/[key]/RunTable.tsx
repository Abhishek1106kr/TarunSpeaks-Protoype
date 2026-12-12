'use client'

import Link from 'next/link'
import { Fragment, useState } from 'react'
import { ChevronRight, FileText } from 'lucide-react'

export type RunRow = {
  id: string
  when: string
  trigger: string
  status: string
  input: string
  output: string
  error: string | null
  sources: { title: string; sourcePath: string }[]
  toolCalls: { tool: string; args: string; result: string; ok: boolean }[]
  tokens: number
  cost: string | null
}

const statusTone: Record<string, string> = { done: 'f-green', failed: 'f-red', running: 'f-amber' }

// Run history: one row per run; a row opens to its input, output, cited sources and tool calls.
export function RunTable({ runs }: { runs: RunRow[] }) {
  const [open, setOpen] = useState<string | null>(runs[0]?.id ?? null)
  return (
    <div className="table-wrap">
      <table className="run-table">
        <thead>
          <tr>
            <th scope="col">Run</th>
            <th scope="col">Status</th>
            <th scope="col" className="num hide-narrow">
              Tool calls
            </th>
            <th scope="col" className="num">
              Tokens
            </th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => {
            const expanded = open === run.id
            return (
              <Fragment key={run.id}>
                <tr data-open={expanded ? '' : undefined}>
                  <td>
                    <button type="button" className="run-toggle" aria-expanded={expanded} aria-controls={`run-${run.id}`} onClick={() => setOpen(expanded ? null : run.id)}>
                      <ChevronRight className="icon-sm" aria-hidden="true" />
                      {run.when}
                    </button>
                    <span className="cell-sub">{run.trigger === 'manual' ? 'Run now' : run.trigger}</span>
                  </td>
                  <td>
                    <span className={`flag ${statusTone[run.status] ?? 'f-off'}`}>{run.status === 'done' ? 'Done' : run.status === 'failed' ? 'Failed' : run.status}</span>
                  </td>
                  <td className="num hide-narrow">{run.toolCalls.length}</td>
                  <td className="num">
                    {run.tokens.toLocaleString('en-GB')}
                    {run.cost ? <span className="cell-sub">about ${run.cost}</span> : null}
                  </td>
                </tr>
                {expanded ? (
                  <tr className="run-detail" id={`run-${run.id}`}>
                    <td colSpan={4}>
                      <div className="run-detail-grid">
                        <div>
                          <h4>Input</h4>
                          <pre>{run.input || 'None'}</pre>
                        </div>
                        <div>
                          <h4>Output</h4>
                          <pre>{run.error ? `Failed: ${run.error}` : run.output || 'No text output.'}</pre>
                        </div>
                        <div className="wide">
                          <h4>Sources cited</h4>
                          {run.sources.length ? (
                            <ul className="d3-chips">
                              {run.sources.map((s) => (
                                <li key={`${s.sourcePath}-${s.title}`}>
                                  <Link className="d3-chip" href={`/knowledge/source?path=${encodeURIComponent(s.sourcePath)}`} title={s.title}>
                                    <FileText className="icon-sm" aria-hidden="true" />
                                    {s.sourcePath}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="meta">None</p>
                          )}
                        </div>
                        <div className="wide">
                          <h4>Tool calls</h4>
                          {run.toolCalls.length ? (
                            <ol className="run-calls">
                              {run.toolCalls.map((call, i) => (
                                <li key={i}>
                                  <code>{call.tool}</code> {call.ok ? '' : <span className="flag f-red">Failed</span>} <span className="muted">{call.args}</span>
                                </li>
                              ))}
                            </ol>
                          ) : (
                            <p className="meta">None</p>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
