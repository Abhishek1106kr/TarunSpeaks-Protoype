import type { ReactNode } from 'react'

export type FlagTone = 'red' | 'amber' | 'blue' | 'green' | 'off'

// A small status pill. Red, amber and green carry meaning (overdue, waiting, on); blue marks something selected or new; off is neutral.
export function Flag({ tone = 'off', children, title }: { tone?: FlagTone; children: ReactNode; title?: string }) {
  return (
    <span className={`flag f-${tone}`} title={title}>
      {children}
    </span>
  )
}
