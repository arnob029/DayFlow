export interface ToastMessage {
  id: number
  text: string
}

/** Polite live region; always mounted so screen readers announce new messages. */
export function Toast({ toast }: { toast: ToastMessage | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 sm:bottom-6"
    >
      {toast && (
        <div
          key={toast.id}
          className="df-toast rounded-md bg-ink px-3.5 py-2 text-[13.5px] font-medium text-paper shadow-lg"
        >
          {toast.text}
        </div>
      )}
    </div>
  )
}
