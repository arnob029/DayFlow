import { Check, Pencil, Trash2 } from 'lucide-react'
import { formatRelativeDate, formatTime } from '../../lib/dates.ts'
import { isOverdue } from '../../lib/selectors.ts'
import type { Priority, Task } from '../../types/task.ts'
import { IconButton } from '../ui/Button.tsx'

export type GutterMode = 'time' | 'date'

export interface TaskItemHandlers {
  onToggle: (task: Task) => void
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
}

interface TaskItemProps extends TaskItemHandlers {
  task: Task
  todayKey: string
  nowMinutes: number
  gutter: GutterMode
  canEdit: boolean
}

const PRIORITY_LABEL: Record<Priority, string> = { low: 'Low', medium: 'Medium', high: 'High' }
const PRIORITY_LEVEL: Record<Priority, number> = { low: 1, medium: 2, high: 3 }
const PRIORITY_COLOR: Record<Priority, string> = {
  low: 'bg-muted',
  medium: 'bg-ink',
  high: 'bg-danger',
}
const TICK_HEIGHTS = ['h-1.5', 'h-2.5', 'h-3.5']

function PriorityTicks({ priority }: { priority: Priority }) {
  const level = PRIORITY_LEVEL[priority]
  const label = `${PRIORITY_LABEL[priority]} priority`
  return (
    <span className="flex h-5 w-4 shrink-0 items-end justify-end gap-[2px] pb-[3px]" title={label}>
      <span className="sr-only">{label}</span>
      {TICK_HEIGHTS.map((h, i) => (
        <span
          key={h}
          aria-hidden="true"
          className={`w-[3px] rounded-[1px] ${h} ${i < level ? PRIORITY_COLOR[priority] : 'bg-rule-strong'}`}
        />
      ))}
    </span>
  )
}

function Gutter({ task, todayKey, mode }: { task: Task; todayKey: string; mode: GutterMode }) {
  if (mode === 'time') {
    return (
      <span className="block">
        {task.dueTime ? formatTime(task.dueTime) : <span aria-label="No time">—</span>}
      </span>
    )
  }
  return (
    <>
      <span className="block">
        {task.dueDate ? formatRelativeDate(task.dueDate, todayKey) : 'No date'}
      </span>
      {task.dueTime && <span className="block text-[11.5px]">{formatTime(task.dueTime)}</span>}
    </>
  )
}

export function TaskItem({
  task,
  todayKey,
  nowMinutes,
  gutter,
  canEdit,
  onToggle,
  onEdit,
  onDelete,
}: TaskItemProps) {
  const overdue = isOverdue(task, todayKey, nowMinutes)
  return (
    <li className="df-row flex items-start gap-3 border-b border-rule py-3">
      <div
        className={`w-14 shrink-0 pt-[2px] sm:w-[72px] text-right text-[12.5px] leading-snug tabular-nums ${overdue ? 'text-danger' : 'text-muted'}`}
      >
        <Gutter task={task} todayKey={todayKey} mode={gutter} />
      </div>

      <button
        type="button"
        role="checkbox"
        aria-checked={task.completed}
        aria-label={task.title}
        title={task.completed ? 'Reopen task' : 'Mark as done'}
        disabled={!canEdit}
        onClick={() => onToggle(task)}
        className="df-check mt-px"
      >
        {task.completed && <Check size={13} strokeWidth={3} aria-hidden="true" />}
      </button>

      <div className="min-w-0 flex-1">
        {canEdit ? (
          <button
            type="button"
            onClick={() => onEdit(task)}
            className={`block w-full break-words text-left text-[14.5px] leading-snug hover:text-accent ${task.completed ? 'df-title-done' : 'text-ink'}`}
          >
            {task.title}
          </button>
        ) : (
          <p
            className={`break-words text-[14.5px] leading-snug ${task.completed ? 'df-title-done' : 'text-ink'}`}
          >
            {task.title}
          </p>
        )}
        {task.description && (
          <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap break-words text-[13px] text-muted">
            {task.description}
          </p>
        )}
        {(overdue || task.category) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px]">
            {overdue && (
              <span className="rounded-sm bg-danger-soft px-1.5 py-px font-medium text-danger">
                Overdue
              </span>
            )}
            {task.category && (
              <span className="rounded-sm border border-rule px-1.5 py-px text-muted">
                {task.category}
              </span>
            )}
          </div>
        )}
      </div>

      <PriorityTicks priority={task.priority} />

      <div className="df-row-actions -my-1 flex shrink-0">
        <IconButton label={`Edit “${task.title}”`} disabled={!canEdit} onClick={() => onEdit(task)}>
          <Pencil size={15} aria-hidden="true" />
        </IconButton>
        <IconButton
          label={`Delete “${task.title}”`}
          tone="danger"
          disabled={!canEdit}
          onClick={() => onDelete(task)}
        >
          <Trash2 size={15} aria-hidden="true" />
        </IconButton>
      </div>
    </li>
  )
}
