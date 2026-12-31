import { CalendarDays, CircleCheck, ListTodo, Monitor, Moon, Sun, Sunrise, type LucideIcon } from 'lucide-react'
import type { ThemePreference, ViewId } from '../../types/task.ts'

export interface NavItem {
  id: ViewId
  label: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'today', label: 'Today', icon: Sunrise },
  { id: 'upcoming', label: 'Upcoming', icon: CalendarDays },
  { id: 'all', label: 'All tasks', icon: ListTodo },
  { id: 'completed', label: 'Completed', icon: CircleCheck },
]

export const THEME_OPTIONS: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Auto', icon: Monitor },
]

export function nextTheme(current: ThemePreference): ThemePreference {
  const i = THEME_OPTIONS.findIndex((o) => o.value === current)
  return THEME_OPTIONS[(i + 1) % THEME_OPTIONS.length]?.value ?? 'system'
}
