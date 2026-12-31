export const PRIORITIES = ['low', 'medium', 'high'] as const
export type Priority = (typeof PRIORITIES)[number]

export interface Task {
  id: string
  title: string
  description: string
  priority: Priority
  /** Empty string means no category. */
  category: string
  /** Local calendar date, YYYY-MM-DD, or null when undated. */
  dueDate: string | null
  /** Local time, HH:mm, only allowed with a dueDate. */
  dueTime: string | null
  completed: boolean
  completedAt: string | null
  createdAt: string
  updatedAt: string
}

/** What the task form produces after validation. */
export interface TaskInput {
  title: string
  description: string
  priority: Priority
  category: string
  dueDate: string | null
  dueTime: string | null
}

export type ThemePreference = 'light' | 'dark' | 'system'

export type ViewId = 'today' | 'upcoming' | 'all' | 'completed'

export type SortKey = 'due' | 'priority' | 'created' | 'alpha'
export type StatusFilter = 'open' | 'completed' | 'all'

export interface TaskFilters {
  query: string
  priority: Priority | 'all'
  category: string | 'all'
  status: StatusFilter
  sort: SortKey
}
