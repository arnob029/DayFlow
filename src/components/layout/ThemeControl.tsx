import type { ThemePreference } from '../../types/task.ts'
import { IconButton } from '../ui/Button.tsx'
import { THEME_OPTIONS, nextTheme } from './navigation.ts'

interface ThemeControlProps {
  value: ThemePreference
  onChange: (value: ThemePreference) => void
}

/** Three-way segmented control (Light / Dark / Auto) for the wide sidebar. */
export function ThemeSegmented({ value, onChange }: ThemeControlProps) {
  return (
    <fieldset>
      <legend className="sr-only">Theme</legend>
      <div className="grid grid-cols-3 rounded-md border border-rule p-0.5">
        {THEME_OPTIONS.map(({ value: v, label, icon: Icon }) => (
          <label
            key={v}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-[5px] py-1.5 text-[12.5px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${value === v ? 'bg-sunk font-medium text-ink' : 'text-muted hover:text-ink'}`}
          >
            <input
              type="radio"
              name="theme"
              value={v}
              checked={value === v}
              onChange={() => onChange(v)}
              className="sr-only"
            />
            <Icon size={14} aria-hidden="true" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Single button that cycles the theme, for the icon rail and mobile top bar. */
export function ThemeCycleButton({ value, onChange }: ThemeControlProps) {
  const current = THEME_OPTIONS.find((o) => o.value === value) ?? THEME_OPTIONS[2]
  const next = nextTheme(value)
  const nextLabel = THEME_OPTIONS.find((o) => o.value === next)?.label ?? ''
  if (!current) return null
  const Icon = current.icon
  return (
    <IconButton
      label={`Theme: ${current.label}. Switch to ${nextLabel}`}
      onClick={() => onChange(next)}
    >
      <Icon size={17} aria-hidden="true" />
    </IconButton>
  )
}
