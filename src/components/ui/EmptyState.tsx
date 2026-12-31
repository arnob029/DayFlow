import type { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  children?: ReactNode
  action?: ReactNode
}

export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="border-t border-rule py-10 sm:pl-[84px]">
      <p className="font-serif text-[19px] text-ink">{title}</p>
      {children && <div className="mt-1.5 max-w-[52ch] text-[13.5px] text-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
