import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { hasActiveFilters, DEFAULT_FILTERS } from '../components/tasks/TaskToolbar.tsx'
import type { TaskListContext } from '../components/tasks/TaskList.tsx'
import { Button } from '../components/ui/Button.tsx'
import { EmptyState } from '../components/ui/EmptyState.tsx'
import type { Task, TaskFilters } from '../types/task.ts'

export interface ViewProps extends TaskListContext {
  /** Every task, unfiltered. Views apply the toolbar filters themselves. */
  tasks: readonly Task[]
  now: Date
  filters: TaskFilters
  onFiltersChange: (filters: TaskFilters) => void
  categories: string[]
  onAdd: () => void
}

export function ViewHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="mb-6 sm:pl-[84px]">
      <h1 id="view-heading" tabIndex={-1} className="font-serif text-[30px] leading-tight text-ink outline-none">
        {title}
      </h1>
      <p className="mt-1 text-[13.5px] text-muted">{subtitle}</p>
    </header>
  )
}

export function AddTaskButton({ onAdd, canEdit, children = 'Add task' }: { onAdd: () => void; canEdit: boolean; children?: ReactNode }) {
  return (
    <Button variant="primary" onClick={onAdd} disabled={!canEdit}>
      <Plus size={16} aria-hidden="true" />
      {children}
    </Button>
  )
}

/** Shown when tasks exist but none match the search or filters. */
export function NoMatches({ filters, onFiltersChange }: Pick<ViewProps, 'filters' | 'onFiltersChange'>) {
  return (
    <EmptyState
      title="No tasks match these filters."
      action={
        hasActiveFilters(filters) && (
          <Button
            onClick={() =>
              onFiltersChange({
                ...filters,
                query: DEFAULT_FILTERS.query,
                priority: DEFAULT_FILTERS.priority,
                category: DEFAULT_FILTERS.category,
              })
            }
          >
            Clear filters
          </Button>
        )
      }
    >
      Try a different search, or clear the filters to see everything.
    </EmptyState>
  )
}

export function listContext(props: ViewProps): TaskListContext {
  return {
    todayKey: props.todayKey,
    nowMinutes: props.nowMinutes,
    canEdit: props.canEdit,
    onToggle: props.onToggle,
    onEdit: props.onEdit,
    onDelete: props.onDelete,
  }
}
