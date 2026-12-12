import type { Metadata } from 'next'
import { ListChecks } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { TaskItem, type TaskRow } from '@/components/TaskList'
import { EmptyState, SectionHead } from '@/components/ui'
import { listUsers } from '@/lib/crm'
import { plural, todayIso } from '@/lib/format'
import { tasksForBoard } from '@/lib/ui/pipeline'
import { createTaskAction } from '../actions'
import s from '../leads/pipeline.module.css'

export const metadata: Metadata = { title: 'Tasks' }

export default async function TasksPage() {
  const [{ open, done }, users] = await Promise.all([tasksForBoard(), listUsers()])
  const today = todayIso()
  const groups: { key: string; title: string; tasks: TaskRow[]; empty: string }[] = [
    { key: 'overdue', title: 'Overdue', tasks: open.filter((t) => t.dueDate && t.dueDate < today), empty: 'Nothing overdue.' },
    { key: 'today', title: 'Today', tasks: open.filter((t) => t.dueDate === today), empty: 'Nothing due today.' },
    { key: 'upcoming', title: 'Upcoming', tasks: open.filter((t) => !t.dueDate || t.dueDate > today), empty: 'Nothing planned yet.' },
    { key: 'done', title: 'Done', tasks: done, empty: 'Ticked tasks show here.' },
  ]

  return (
    <div className={`page ${s.scope} ${s.page}`}>
      <div className={s.head}>
        <div>
          <h1>Tasks</h1>
          <p className={s.headSub}>{plural(open.length, 'open task')}. Follow-ups from leads, from the team and from connected agents.</p>
        </div>
      </div>

      <div className={s.groups}>
        <section aria-labelledby="new-task-title">
          <h2 id="new-task-title" className="visually-hidden">
            Add a task
          </h2>
          <ActionForm action={createTaskAction} submitLabel="Add task" pendingLabel="Adding" className={s.quickAdd} submitClassName="btn btn-primary btn-tiny">
            <label className={s.grow}>
              <span className="visually-hidden">Task</span>
              <input className={s.control} name="title" required maxLength={300} placeholder="Add a task" />
            </label>
            <label>
              <span className="visually-hidden">Due date</span>
              <input className={s.control} type="date" name="dueDate" defaultValue={today} />
            </label>
            <label>
              <span className="visually-hidden">Assignee</span>
              <select className={s.control} name="assigneeId" defaultValue="">
                <option value="">Unassigned</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </label>
          </ActionForm>
        </section>

        {open.length === 0 && done.length === 0 ? (
          <EmptyState icon={ListChecks} title="No tasks yet">
            Add one above or on a lead. Agents with write access can add them too.
          </EmptyState>
        ) : (
          groups.map((group) => (
            <section key={group.key} className={s.group} aria-labelledby={`group-${group.key}`}>
              <SectionHead title={group.title} id={`group-${group.key}`} meta={group.tasks.length} />
              {group.tasks.length ? (
                <ul className={s.taskList}>
                  {group.tasks.map((task) => (
                    <TaskItem key={task.id} task={task} />
                  ))}
                </ul>
              ) : (
                <p className={s.note}>{group.empty}</p>
              )}
            </section>
          ))
        )}
      </div>
    </div>
  )
}
