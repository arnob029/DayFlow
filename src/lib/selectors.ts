import type { Priority, SortKey, Task, TaskFilters, ViewId } from '../types/task.ts'
import { addDays, timeToMinutes } from './dates.ts'

const PRIORITY_RANK: Record<Priority, number> = { high: 3, medium: 2, low: 1 }

/** Incomplete tasks due before today (shown in the Overdue section). */
export function selectOverdue(tasks: readonly Task[], todayKey: string): Task[] {
  return tasks.filter((t) => !t.completed && t.dueDate !== null && t.dueDate < todayKey)
}

/** Incomplete tasks due today. */
export function selectDueToday(tasks: readonly Task[], todayKey: string): Task[] {
  return tasks.filter((t) => !t.completed && t.dueDate === todayKey)
}

/** Completed tasks that were due today (for the "Done today" disclosure). */
export function selectDoneToday(tasks: readonly Task[], todayKey: string): Task[] {
  return tasks.filter((t) => t.completed && t.dueDate === todayKey)
}

/** Incomplete tasks due after today. */
export function selectUpcoming(tasks: readonly Task[], todayKey: string): Task[] {
  return tasks.filter((t) => !t.completed && t.dueDate !== null && t.dueDate > todayKey)
}

export function selectCompleted(tasks: readonly Task[]): Task[] {
  return tasks
    .filter((t) => t.completed)
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
}

/** True when a task due today has a time that has already passed. */
export function isPastDueTimeToday(task: Task, todayKey: string, nowMinutes: number): boolean {
  return (
    !task.completed &&
    task.dueDate === todayKey &&
    task.dueTime !== null &&
    timeToMinutes(task.dueTime) < nowMinutes
  )
}

/** Overdue for badges: due before today, or due today with a passed time. */
export function isOverdue(task: Task, todayKey: string, nowMinutes: number): boolean {
  if (task.completed || task.dueDate === null) return false
  return task.dueDate < todayKey || isPastDueTimeToday(task, todayKey, nowMinutes)
}

export interface TodayProgress {
  done: number
  total: number
}

/** Progress over every task due today (completed or not). Earlier overdue tasks are excluded. */
export function selectTodayProgress(tasks: readonly Task[], todayKey: string): TodayProgress {
  let done = 0
  let total = 0
  for (const t of tasks) {
    if (t.dueDate !== todayKey) continue
    total += 1
    if (t.completed) done += 1
  }
  return { done, total }
}

export interface TaskGroup {
  id: string
  label: string
  tasks: Task[]
}

/** Groups upcoming tasks into Tomorrow, Next 7 days and Later. */
export function groupUpcoming(tasks: readonly Task[], todayKey: string): TaskGroup[] {
  const tomorrow = addDays(todayKey, 1)
  const weekEnd = addDays(todayKey, 7)
  const groups: TaskGroup[] = [
    { id: 'tomorrow', label: 'Tomorrow', tasks: [] },
    { id: 'week', label: 'Next 7 days', tasks: [] },
    { id: 'later', label: 'Later', tasks: [] },
  ]
  for (const t of tasks) {
    if (t.dueDate === null) continue
    const group = t.dueDate === tomorrow ? groups[0] : t.dueDate <= weekEnd ? groups[1] : groups[2]
    group?.tasks.push(t)
  }
  return groups.filter((g) => g.tasks.length > 0)
}

export function listCategories(tasks: readonly Task[]): string[] {
  const seen = new Map<string, string>()
  for (const t of tasks) {
    if (t.category === '') continue
    const key = t.category.toLocaleLowerCase()
    if (!seen.has(key)) seen.set(key, t.category)
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
}

export function matchesQuery(task: Task, query: string): boolean {
  const q = query.trim().toLocaleLowerCase()
  if (q === '') return true
  return (
    task.title.toLocaleLowerCase().includes(q) ||
    task.description.toLocaleLowerCase().includes(q) ||
    task.category.toLocaleLowerCase().includes(q)
  )
}

export function filterTasks(
  tasks: readonly Task[],
  filters: Pick<TaskFilters, 'query' | 'priority' | 'category'> & {
    status?: TaskFilters['status']
  },
): Task[] {
  const category = filters.category === 'all' ? null : filters.category.toLocaleLowerCase()
  return tasks.filter((t) => {
    if (filters.status === 'open' && t.completed) return false
    if (filters.status === 'completed' && !t.completed) return false
    if (filters.priority !== 'all' && t.priority !== filters.priority) return false
    if (category !== null && t.category.toLocaleLowerCase() !== category) return false
    return matchesQuery(t, filters.query)
  })
}

/**
 * The toolbar filters as they apply to one view. The status filter is shown
 * only in All tasks; the other views already fix which statuses they list, so
 * the shared status setting must not hide their tasks.
 */
export function filterForView(
  tasks: readonly Task[],
  filters: TaskFilters,
  view: ViewId,
): Task[] {
  return filterTasks(tasks, view === 'all' ? filters : { ...filters, status: 'all' })
}

function compareDue(a: Task, b: Task): number {
  // Undated tasks last; within a day, timed tasks first by time.
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1
    if (b.dueDate === null) return -1
    return a.dueDate < b.dueDate ? -1 : 1
  }
  if (a.dueTime !== b.dueTime) {
    if (a.dueTime === null) return 1
    if (b.dueTime === null) return -1
    return a.dueTime < b.dueTime ? -1 : 1
  }
  return 0
}

function comparePriority(a: Task, b: Task): number {
  return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]
}

function compareCreatedDesc(a: Task, b: Task): number {
  return b.createdAt.localeCompare(a.createdAt)
}

function compareAlpha(a: Task, b: Task): number {
  return a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true })
}

export function sortTasks(tasks: readonly Task[], sort: SortKey): Task[] {
  const chains: Record<SortKey, ((a: Task, b: Task) => number)[]> = {
    due: [compareDue, comparePriority, compareCreatedDesc],
    priority: [comparePriority, compareDue, compareCreatedDesc],
    created: [compareCreatedDesc],
    alpha: [compareAlpha, compareDue],
  }
  const chain = chains[sort]
  return [...tasks].sort((a, b) => {
    for (const cmp of chain) {
      const r = cmp(a, b)
      if (r !== 0) return r
    }
    return a.id.localeCompare(b.id)
  })
}

export interface ViewCounts {
  today: number
  upcoming: number
  all: number
  completed: number
}

export function selectViewCounts(tasks: readonly Task[], todayKey: string): ViewCounts {
  return {
    today: selectDueToday(tasks, todayKey).length + selectOverdue(tasks, todayKey).length,
    upcoming: selectUpcoming(tasks, todayKey).length,
    all: tasks.filter((t) => !t.completed).length,
    completed: tasks.filter((t) => t.completed).length,
  }
}
