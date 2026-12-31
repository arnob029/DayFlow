import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink hover:bg-accent-hover',
  secondary: 'border border-rule-strong bg-surface text-ink hover:bg-sunk',
  ghost: 'text-muted hover:bg-sunk hover:text-ink',
  danger: 'bg-danger text-surface hover:opacity-90',
}

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors ' +
  'disabled:cursor-not-allowed disabled:opacity-50 select-none df-touch'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md'
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  const sizing = size === 'sm' ? 'h-8 px-2.5 text-[13px]' : 'h-9 px-3.5 text-[13.5px]'
  return <button type={type} className={`${BASE} ${sizing} ${VARIANTS[variant]} ${className}`} {...rest} />
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  children: ReactNode
  tone?: 'default' | 'danger'
}

/** Square icon-only button; `label` becomes its accessible name and hover hint. */
export function IconButton({
  label,
  children,
  tone = 'default',
  className = '',
  type = 'button',
  ...rest
}: IconButtonProps) {
  const toneClass =
    tone === 'danger' ? 'text-muted hover:bg-danger-soft hover:text-danger' : 'text-muted hover:bg-sunk hover:text-ink'
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`df-touch inline-grid h-8 w-8 place-items-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${toneClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}
