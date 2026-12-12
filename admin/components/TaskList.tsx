'use client'

import Link from 'next/link'
import { useOptimistic, useTransition } from 'react'
import { setTaskDoneAction } from '@/app/(app)/actions'
import { Avatar, Flag } from '@/components/ui'
import { formatDue, todayIso } from '@/lib/format'
import s from '@/app/(app)/leads/pipeline.module.css'
import { toast } from './Toaster'

export type TaskRow = { id: string; title: string; dueDate: string | null; done: boolean; leadId: string | null; leadTitle: string | null; assigneeName?: string | null }

const dayMs = 86_400_000
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / dayMs)
const shortDue = (value: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))

// Red when overdue, amber when due today, neutral otherwise. The full date sits in the tooltip.
export function DueDate({ value, done }: { value: string | null; done: boolean }) {
  if (!value) return done ? null : <span className={s.muted}>No due date</span>
  const late = daysBetween(value, todayIso())
  if (done) return <Flag title={formatDue(value)}>{`Due ${shortDue(value)}`}</Flag>
  if (late > 0) return <Flag tone="red" title={formatDue(value)}>{late === 1 ? 'Overdue 1 day' : `Overdue ${late} days`}</Flag>
  if (late === 0) return <Flag tone="amber" title={formatDue(value)}>Due today</Flag>
  if (late === -1) return <Flag title={formatDue(value)}>Due tomorrow</Flag>
  return <Flag title={formatDue(value)}>{`Due ${shortDue(value)}`}</Flag>
}

// A real checkbox. The tick shows at once (optimistic) and rolls back with a toast if the save fails.
export function TaskCheck({ task, onDone }: { task: TaskRow; onDone?: (done: boolean) => void }) {
  const [pending, start] = useTransition()
  const [done, setDone] = useOptimistic(task.done)
  return (
    <input
      type="checkbox"
      className={s.check}
      checked={done}
      aria-label={`${task.title}: ${done ? 'done' : 'open'}`}
      aria-busy={pending}
      onChange={(event) => {
        const next = event.target.checked
        start(async () => {
          setDone(next)
          onDone?.(next)
          const result = await setTaskDoneAction(task.id, next)
          if (result.error) {
            onDone?.(!next)
            toast(result.error, 'error')
          } else toast(next ? 'Task done' : 'Task reopened')
        })
      }}
    />
  )
}

export function TaskItem({ task, showLead = true }: { task: TaskRow; showLead?: boolean }) {
  const [done, setDone] = useOptimistic(task.done)
  return (
    <li className={s.taskItem}>
      <TaskCheck task={task} onDone={setDone} />
      <div className="grow">
        <span className={s.taskTitle} data-done={done}>
          {task.title}
        </span>
        {showLead && task.leadId ? (
          <span className={s.taskMeta}>
            <Link href={`/leads/${task.leadId}`}>{task.leadTitle}</Link>
          </span>
        ) : null}
      </div>
      <span className={s.taskEnd}>
        <DueDate value={task.dueDate} done={done} />
        {task.assigneeName ? <Avatar name={task.assigneeName} size="sm" label={`Assigned to ${task.assigneeName}`} /> : null}
      </span>
    </li>
  )
}

export function TaskList({ tasks, showLead = true }: { tasks: TaskRow[]; showLead?: boolean }) {
  return (
    <ul className={`${s.scope} ${s.taskList}`}>
      {tasks.map((task) => (
        <TaskItem key={task.id} task={task} showLead={showLead} />
      ))}
    </ul>
  )
}
