import { X } from 'lucide-react'
import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react'
import { wrapFocusIndex } from '../../lib/focus.ts'
import { IconButton } from './Button.tsx'

const TABBABLE =
  'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])'

/** Controls Tab can reach, in document order: enabled, rendered, one stop per radio group. */
function tabbables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(TABBABLE)).filter((el) => {
    if (el.matches(':disabled') || el.tabIndex < 0 || el.getClientRects().length === 0) return false
    if (el instanceof HTMLInputElement && el.type === 'radio' && !el.checked && el.name !== '') {
      return !root.querySelector(`input[type="radio"][name="${CSS.escape(el.name)}"]:checked`)
    }
    return true
  })
}

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Full-height sheet on small screens. */
  sheet?: boolean
}

/**
 * Native modal <dialog>: the browser makes the rest of the page inert and
 * handles Escape. Focus goes to [data-autofocus] (or the first control) and
 * returns to the element that opened the dialog.
 */
export function Dialog({ open, onClose, title, children, sheet = false }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const openRef = useRef(open)
  const onCloseRef = useRef(onClose)
  const titleId = useId()

  // Declared first so the refs are current before the show/close effect runs.
  useEffect(() => {
    openRef.current = open
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      returnFocus.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
      dialog.showModal()
      const preferred = dialog.querySelector<HTMLElement>('[data-autofocus]')
      preferred?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const restore = () => {
      const el = returnFocus.current
      returnFocus.current = null
      if (el && el.isConnected) el.focus()
      // The browser can close a modal on its own (e.g. a repeated Escape that
      // ignores preventDefault). Keep React state in sync so it can reopen.
      if (openRef.current) onCloseRef.current()
    }
    dialog.addEventListener('close', restore)
    return () => dialog.removeEventListener('close', restore)
  }, [])

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault()
    onClose()
  }

  // Chromium lets Tab leave a modal dialog for the page itself and the browser
  // toolbar. Wrap from the last control to the first and back instead.
  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
    const items = tabbables(event.currentTarget)
    const active = document.activeElement
    const index = items.findIndex((el) => el === active)
    const next = wrapFocusIndex(items.length, index, event.shiftKey)
    if (next === null) return
    event.preventDefault()
    items[next]?.focus()
  }

  return (
    <dialog
      ref={ref}
      className={`df-dialog ${sheet ? 'df-sheet' : ''}`}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onKeyDown={handleKeyDown}
    >
      {open && (
        <div className="flex max-h-[inherit] flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-rule px-5 py-3.5">
            <h2 id={titleId} className="font-serif text-[19px] leading-tight text-ink">
              {title}
            </h2>
            <IconButton label="Close" onClick={onClose}>
              <X size={18} aria-hidden="true" />
            </IconButton>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}
