import type { Metadata } from 'next'
import { ChartColumn } from 'lucide-react'
import { EmptyState, Flag, SectionHead } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { lastDays } from '@/lib/format'
import { dailyToolCalls, recentToolCalls } from '@/lib/ui/agents'
import { Ago } from '@/lib/ui/time'

export const metadata: Metadata = { title: 'Usage' }

const DAYS = 14
const W = 720
const H = 200
const PAD = { top: 8, right: 8, bottom: 24, left: 32 }
const dayLabel = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))

// A nice round top for the y axis: 1, 2, 5, 10, 20, 50 ...
function niceMax(n: number) {
  if (n <= 4) return Math.max(1, n)
  const p = 10 ** Math.floor(Math.log10(n))
  return [1, 2, 5, 10].map((m) => m * p).find((v) => v >= n) ?? n
}

export default async function UsagePage() {
  await requireAdmin()
  const [rows, recent] = await Promise.all([dailyToolCalls(DAYS), recentToolCalls(30)])
  const days = lastDays(DAYS)
  const agents = [...new Set(rows.map((r) => r.agent))]
  const totals = days.map((d) => rows.filter((r) => r.day === d).reduce((s, r) => s + r.calls, 0))
  const top = niceMax(Math.max(0, ...totals))
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const slot = plotW / DAYS
  const barW = Math.min(28, slot * 0.6)
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH
  const series = (agent: string) => `us-s${Math.min(agents.indexOf(agent) + 1, 6)}`
  const total = totals.reduce((s, n) => s + n, 0)
  const failed = rows.reduce((s, r) => s + r.failed, 0)

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Usage</h1>
          <p>Tool calls by agent over the last {DAYS} days, counted from the audit log. Built-in agents and outside connections both appear.</p>
        </div>
      </div>

      <section className="d3-section" aria-labelledby="chart-title">
        <SectionHead id="chart-title" title="Tool calls per day" meta={total ? `${total} in ${DAYS} days${failed ? `, ${failed} failed` : ''}` : undefined} />
        {agents.length ? (
          <div className="us-chart">
            <ul className="us-legend" aria-label="Agents">
              {agents.map((a) => (
                <li key={a}>
                  <span className={`us-key ${series(a)}`} aria-hidden="true" />
                  {a}
                </li>
              ))}
            </ul>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Stacked bar chart of tool calls per day for the last ${DAYS} days. The table below has the same numbers.`}>
              {[0, top / 2, top].map((v) => (
                <g key={v}>
                  <line className="us-grid" x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} />
                  <text className="us-axis" x={PAD.left - 6} y={y(v) + 4} textAnchor="end">
                    {Number.isInteger(v) ? v : v.toFixed(1)}
                  </text>
                </g>
              ))}
              {days.map((d, i) => {
                let acc = 0
                const x = PAD.left + i * slot + (slot - barW) / 2
                return (
                  <g key={d}>
                    {agents.map((a) => {
                      const n = rows.find((r) => r.day === d && r.agent === a)?.calls ?? 0
                      if (!n) return null
                      const y0 = y(acc)
                      acc += n
                      return (
                        <rect key={a} className={series(a)} x={x} width={barW} y={y(acc)} height={Math.max(1, y0 - y(acc))} rx={2}>
                          <title>{`${a}, ${dayLabel(d)}: ${n}`}</title>
                        </rect>
                      )
                    })}
                    {i % 2 === DAYS % 2 || i === DAYS - 1 ? (
                      <text className="us-axis" x={PAD.left + i * slot + slot / 2} y={H - 6} textAnchor="middle">
                        {dayLabel(d)}
                      </text>
                    ) : null}
                  </g>
                )
              })}
            </svg>
            <details className="us-data">
              <summary>Show the numbers as a table</summary>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Agent</th>
                      <th scope="col" className="num">
                        Calls
                      </th>
                      <th scope="col" className="num">
                        Failed
                      </th>
                      <th scope="col" className="hide-narrow">
                        Busiest day
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {agents.map((a) => {
                      const mine = rows.filter((r) => r.agent === a)
                      const busiest = mine.reduce((b, r) => (r.calls > b.calls ? r : b), mine[0])
                      return (
                        <tr key={a}>
                          <td>{a}</td>
                          <td className="num">{mine.reduce((s, r) => s + r.calls, 0)}</td>
                          <td className="num">{mine.reduce((s, r) => s + r.failed, 0)}</td>
                          <td className="hide-narrow">
                            {dayLabel(busiest.day)}, {busiest.calls}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        ) : (
          <EmptyState icon={ChartColumn} title={`No tool calls in the last ${DAYS} days`}>
            Calls from the built-in agents and from Claude Code or Codex connections are counted here once they start working.
          </EmptyState>
        )}
      </section>

      <section className="d3-section" aria-labelledby="recent-title">
        <SectionHead id="recent-title" title="Recent calls" meta={recent.length ? `Latest ${recent.length}` : undefined} />
        {recent.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Agent</th>
                  <th scope="col">Tool</th>
                  <th scope="col" className="hide-narrow">
                    Arguments
                  </th>
                  <th scope="col">Result</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((row) => (
                  <tr key={row.id}>
                    <td className="nowrap">
                      <Ago value={row.createdAt} />
                    </td>
                    <td>{row.agentName}</td>
                    <td>
                      <code>{row.tool}</code>
                    </td>
                    <td className="hide-narrow">
                      <code className="muted">{row.argsSummary || 'none'}</code>
                    </td>
                    <td>{row.ok ? <Flag tone="green">OK</Flag> : <Flag tone="red">Failed</Flag>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="meta">No calls yet.</p>
        )}
      </section>
    </div>
  )
}
