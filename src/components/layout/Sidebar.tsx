import { Plus, Trash2 } from 'lucide-react'
import type { ViewCounts } from '../../lib/selectors.ts'
import type { ThemePreference, ViewId } from '../../types/task.ts'
import { NAV_ITEMS } from './navigation.ts'
import { ThemeCycleButton, ThemeSegmented } from './ThemeControl.tsx'

export interface ShellNavProps {
  view: ViewId
  onViewChange: (view: ViewId) => void
  counts: ViewCounts
  canEdit: boolean
  onAdd: () => void
  theme: ThemePreference
  onThemeChange: (theme: ThemePreference) => void
  onDeleteAll: () => void
  deleteAllDisabled: boolean
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className="grid h-6 w-6 place-items-center rounded-[6px] bg-accent text-accent-ink"
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
      </span>
      <span className={`font-serif text-[19px] tracking-tight text-ink ${compact ? 'sr-only lg:not-sr-only' : ''}`}>
        DayFlow
      </span>
    </span>
  )
}

/** Wide sidebar on desktop (≥1024px), icon rail on tablets (640–1023px). */
export function Sidebar({
  view,
  onViewChange,
  counts,
  canEdit,
  onAdd,
  theme,
  onThemeChange,
  onDeleteAll,
  deleteAllDisabled,
}: ShellNavProps) {
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden flex-col border-r border-rule bg-paper sm:flex sm:w-[72px] lg:w-[232px]">
      <div className="flex h-16 items-center justify-center px-5 lg:justify-start">
        <Wordmark compact />
      </div>

      <div className="px-3">
        <button
          type="button"
          onClick={onAdd}
          disabled={!canEdit}
          title={canEdit ? 'Add task' : 'Editing is paused'}
          className="df-touch flex h-10 w-full items-center justify-center gap-2 rounded-md bg-accent text-[13.5px] font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={17} aria-hidden="true" />
          <span className="sr-only lg:not-sr-only">Add task</span>
        </button>
      </div>

      <nav aria-label="Views" className="mt-5 flex-1 px-3">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onViewChange(id)}
                  aria-current={active ? 'page' : undefined}
                  title={label}
                  className={`df-touch flex h-10 w-full items-center justify-center gap-3 rounded-md px-2.5 text-[13.5px] transition-colors lg:justify-start ${active ? 'bg-accent-soft font-medium text-accent' : 'text-ink/80 hover:bg-sunk hover:text-ink'}`}
                >
                  <Icon size={17} aria-hidden="true" className="shrink-0" />
                  <span className="sr-only lg:not-sr-only">{label}</span>
                  <span className="sr-only tabular-nums text-[12.5px] text-muted lg:not-sr-only lg:ml-auto">
                    <span className="sr-only">, </span>
                    {counts[id]}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="space-y-2 border-t border-rule p-3">
        <div className="hidden lg:block">
          <ThemeSegmented value={theme} onChange={onThemeChange} />
        </div>
        <div className="flex justify-center lg:hidden">
          <ThemeCycleButton value={theme} onChange={onThemeChange} />
        </div>
        <button
          type="button"
          onClick={onDeleteAll}
          disabled={deleteAllDisabled}
          title="Delete all tasks"
          className="df-touch flex h-9 w-full items-center justify-center gap-2 rounded-md px-2.5 text-[13px] text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-40 lg:justify-start"
        >
          <Trash2 size={15} aria-hidden="true" />
          <span className="sr-only lg:not-sr-only">Delete all tasks</span>
        </button>
      </div>
    </aside>
  )
}
