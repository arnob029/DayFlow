import { Search, X } from 'lucide-react'
import type { SortKey, TaskFilters } from '../../types/task.ts'
import { Button } from '../ui/Button.tsx'

interface TaskToolbarProps {
  filters: TaskFilters
  onChange: (filters: TaskFilters) => void
  categories: string[]
  showStatus: boolean
  /** Label for the 'due' sort option (the Completed view sorts by completion date). */
  dueSortLabel?: string
}

export const DEFAULT_FILTERS: TaskFilters = {
  query: '',
  priority: 'all',
  category: 'all',
  status: 'open',
  sort: 'due',
}

export function hasActiveFilters(f: TaskFilters): boolean {
  return f.query.trim() !== '' || f.priority !== 'all' || f.category !== 'all'
}

const SELECT = 'df-field w-auto pl-2.5 text-[13px]'

export function TaskToolbar({
  filters,
  onChange,
  categories,
  showStatus,
  dueSortLabel = 'Due date',
}: TaskToolbarProps) {
  const set = <K extends keyof TaskFilters>(key: K, value: TaskFilters[K]) =>
    onChange({ ...filters, [key]: value })

  return (
    <div
      role="search"
      aria-label="Search and filter tasks"
      className="mb-6 flex flex-wrap items-center gap-2 sm:pl-[84px]"
    >
      <div className="relative w-full sm:w-auto sm:min-w-[220px] sm:flex-1">
        <Search
          size={15}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted"
        />
        <label htmlFor="task-search" className="sr-only">
          Search tasks
        </label>
        <input
          id="task-search"
          type="search"
          value={filters.query}
          maxLength={100}
          autoComplete="off"
          spellCheck={false}
          placeholder="Search tasks"
          onChange={(e) => set('query', e.target.value)}
          className="df-field pl-8 text-[13.5px]"
        />
      </div>

      <label className="sr-only" htmlFor="filter-priority">
        Priority
      </label>
      <select
        id="filter-priority"
        className={SELECT}
        value={filters.priority}
        onChange={(e) => set('priority', e.target.value as TaskFilters['priority'])}
      >
        <option value="all">Any priority</option>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
      </select>

      <label className="sr-only" htmlFor="filter-category">
        Category
      </label>
      <select
        id="filter-category"
        className={SELECT}
        value={filters.category}
        onChange={(e) => set('category', e.target.value)}
      >
        <option value="all">Any category</option>
        {categories.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>

      {showStatus && (
        <>
          <label className="sr-only" htmlFor="filter-status">
            Status
          </label>
          <select
            id="filter-status"
            className={SELECT}
            value={filters.status}
            onChange={(e) => set('status', e.target.value as TaskFilters['status'])}
          >
            <option value="open">Open</option>
            <option value="completed">Completed</option>
            <option value="all">All statuses</option>
          </select>
        </>
      )}

      <label className="sr-only" htmlFor="sort-tasks">
        Sort by
      </label>
      <select
        id="sort-tasks"
        className={SELECT}
        value={filters.sort}
        onChange={(e) => set('sort', e.target.value as SortKey)}
      >
        <option value="due">Sort: {dueSortLabel}</option>
        <option value="priority">Sort: Priority</option>
        <option value="created">Sort: Recently added</option>
        <option value="alpha">Sort: A to Z</option>
      </select>

      {hasActiveFilters(filters) && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            onChange({ ...filters, query: '', priority: 'all', category: 'all' })
          }
        >
          <X size={14} aria-hidden="true" />
          Clear filters
        </Button>
      )}
    </div>
  )
}
