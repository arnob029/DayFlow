import type { ReactNode } from 'react'
import type { Task } from '../../types/task.ts'
import { TaskItem, type GutterMode, type TaskItemHandlers } from './TaskItem.tsx'

export interface TaskListContext extends TaskItemHandlers {
  todayKey: string
  nowMinutes: number
  canEdit: boolean
}

interface TaskListProps extends TaskListContext {
  tasks: readonly Task[]
  gutter: GutterMode
  label: string
}

export function TaskList({ tasks, gutter, label, ...ctx }: TaskListProps) {
  return (
    <ul aria-label={label} className="border-t border-rule">
      {tasks.map((task) => (
        <TaskItem key={task.id} task={task} gutter={gutter} {...ctx} />
      ))}
    </ul>
  )
}

interface TaskSectionProps {
  title: string
  count: number
  tone?: 'default' | 'danger'
  children: ReactNode
}

/** A titled group of tasks; the count is part of the heading for screen readers. */
export function TaskSection({ title, count, tone = 'default', children }: TaskSectionProps) {
  return (
    <section className="mt-8 first:mt-0">
      <h2 className="mb-2 flex items-baseline gap-2 sm:pl-[84px]">
        <span className={`font-serif text-[17px] ${tone === 'danger' ? 'text-danger' : 'text-ink'}`}>
          {title}
        </span>
        <span className="text-[12.5px] tabular-nums text-muted">
          <span className="sr-only">, </span>
          {count}
          <span className="sr-only">{count === 1 ? ' task' : ' tasks'}</span>
        </span>
      </h2>
      {children}
    </section>
  )
}
