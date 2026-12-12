import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

// A real empty state: what this place shows, why it is empty, and the next step.
export function EmptyState({ icon: Icon, title, children, action, compact = false }: { icon?: LucideIcon; title: string; children?: ReactNode; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={compact ? 'empty empty-compact' : 'empty'}>
      {Icon ? <Icon className="icon" aria-hidden="true" /> : null}
      <strong>{title}</strong>
      {children ? <p>{children}</p> : null}
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  )
}
