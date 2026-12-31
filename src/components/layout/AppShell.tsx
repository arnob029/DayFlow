import type { ReactNode } from 'react'
import { MobileNav } from './MobileNav.tsx'
import { Sidebar, type ShellNavProps } from './Sidebar.tsx'

export function AppShell({ children, ...nav }: ShellNavProps & { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <Sidebar {...nav} />
      <MobileNav {...nav} />
      <main className="sm:pl-[72px] lg:pl-[232px]">
        <div className="mx-auto max-w-[820px] px-4 pt-6 pb-36 sm:px-8 sm:pt-10 sm:pb-16 lg:px-12">
          {children}
          <p className="mt-16 max-w-[60ch] text-[12.5px] leading-relaxed text-muted sm:pl-[84px]">
            Your tasks are stored only in this browser, without encryption. Anyone who can use this
            browser profile on this device can read them.
          </p>
        </div>
      </main>
    </div>
  )
}
