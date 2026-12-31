import { Plus, Trash2 } from 'lucide-react'
import { IconButton } from '../ui/Button.tsx'
import { NAV_ITEMS } from './navigation.ts'
import { Wordmark, type ShellNavProps } from './Sidebar.tsx'
import { ThemeCycleButton } from './ThemeControl.tsx'

/** Phones (<640px): compact top bar, bottom tab bar and a floating Add button. */
export function MobileNav({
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
    <>
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-rule bg-paper px-4 sm:hidden">
        <Wordmark />
        <div className="flex items-center gap-1">
          <ThemeCycleButton value={theme} onChange={onThemeChange} />
          <IconButton
            label="Delete all tasks"
            tone="danger"
            disabled={deleteAllDisabled}
            onClick={onDeleteAll}
          >
            <Trash2 size={17} aria-hidden="true" />
          </IconButton>
        </div>
      </header>

      <nav
        aria-label="Views"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-rule bg-paper pb-[env(safe-area-inset-bottom)] sm:hidden"
      >
        <ul className="grid grid-cols-4">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onViewChange(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] ${active ? 'font-medium text-accent' : 'text-muted'}`}
                >
                  <Icon size={19} aria-hidden="true" />
                  <span>
                    {label}
                    <span className="sr-only">, {counts[id]}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      <button
        type="button"
        onClick={onAdd}
        disabled={!canEdit}
        aria-label="Add task"
        className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 grid h-13 w-13 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_8px_20px_-8px_rgb(20_20_19/0.5)] transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 sm:hidden"
      >
        <Plus size={22} aria-hidden="true" />
      </button>
    </>
  )
}
