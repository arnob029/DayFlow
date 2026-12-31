import { TriangleAlert, Info } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTaskStore } from '../../state/TaskStore.tsx'
import { Button } from './Button.tsx'
import { ConfirmDialog } from './ConfirmDialog.tsx'

type Tone = 'warn' | 'danger' | 'info'

const TONES: Record<Tone, string> = {
  warn: 'border-warn bg-warn-soft',
  danger: 'border-danger bg-danger-soft',
  info: 'border-rule-strong bg-sunk',
}

function Banner({
  tone,
  title,
  children,
  actions,
  urgent = false,
}: {
  tone: Tone
  title: string
  children?: ReactNode
  actions?: ReactNode
  urgent?: boolean
}) {
  const Icon = tone === 'info' ? Info : TriangleAlert
  return (
    <div
      role={urgent ? 'alert' : 'status'}
      className={`mb-6 flex gap-3 rounded-md border-l-[3px] px-4 py-3 ${TONES[tone]}`}
    >
      <Icon
        size={18}
        aria-hidden="true"
        className={`mt-px shrink-0 ${tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : 'text-muted'}`}
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-ink">{title}</p>
        {children && <div className="mt-0.5 text-[13.5px] text-ink/80">{children}</div>}
        {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  )
}

type PendingConfirm = 'load-latest' | 'keep-mine' | 'start-fresh' | null

/** Explains storage problems and offers explicit, non-destructive recovery choices. */
export function StatusBanner() {
  const store = useTaskStore()
  const { status } = store
  const [pending, setPending] = useState<PendingConfirm>(null)

  const run = async (action: () => Promise<boolean>) => {
    await action()
    setPending(null)
  }

  const banners: ReactNode[] = []

  if (status.conflict) {
    const canKeepMine = status.mode === 'ready' && status.dirty
    banners.push(
      <Banner
        key="conflict"
        tone="danger"
        urgent
        title="Your tasks were changed in another tab."
        actions={
          <>
            <Button
              variant="primary"
              size="sm"
              disabled={status.busy}
              onClick={() => (status.dirty ? setPending('load-latest') : void run(store.loadLatest))}
            >
              Load latest saved tasks
            </Button>
            {canKeepMine && (
              <Button size="sm" disabled={status.busy} onClick={() => setPending('keep-mine')}>
                Keep this tab’s version
              </Button>
            )}
          </>
        }
      >
        {status.dirty
          ? 'This tab has changes that aren’t saved. Editing is paused here so neither version is lost.'
          : 'This tab may be out of date, so editing is paused here until you load the latest tasks.'}
      </Banner>,
    )
  }

  if (status.mode === 'partial' && status.loadInfo.kind === 'partial') {
    const info = status.loadInfo
    banners.push(
      <Banner
        key="partial"
        tone="warn"
        title={`Recovered ${info.tasks.length} of ${info.total} saved tasks.`}
        actions={
          <>
            <Button
              variant="primary"
              size="sm"
              disabled={status.busy}
              onClick={() => void run(store.keepRecovered)}
            >
              Keep recovered tasks
            </Button>
            <Button size="sm" disabled={status.busy} onClick={store.leaveUntouched}>
              Leave saved data untouched
            </Button>
          </>
        }
      >
        <p>
          {info.invalid} {info.invalid === 1 ? 'record' : 'records'} couldn’t be loaded:{' '}
          {info.reasons.join(', ')}.
        </p>
        <p className="mt-1">
          Editing is paused until you choose. Keeping the recovered tasks first stores a backup copy
          of the original saved data in this browser, including the records that couldn’t be loaded.
        </p>
      </Banner>,
    )
  }

  if (status.mode === 'corrupt' && status.loadInfo.kind === 'corrupt') {
    banners.push(
      <Banner
        key="corrupt"
        tone="danger"
        title="Your saved tasks couldn’t be read."
        actions={
          <Button
            variant="primary"
            size="sm"
            disabled={status.busy}
            onClick={() => setPending('start-fresh')}
          >
            Start with an empty list
          </Button>
        }
      >
        {status.loadInfo.reason} Nothing has been changed, and editing is paused until you choose.
      </Banner>,
    )
  }

  if (status.mode === 'readonly') {
    banners.push(
      <Banner key="readonly" tone="info" title="Saved data left untouched.">
        Editing is turned off for this session. Reload the page to choose again.
      </Banner>,
    )
  }

  if (status.mode === 'unavailable') {
    banners.push(
      <Banner key="unavailable" tone="warn" title="Tasks won’t be saved on this device.">
        This browser is blocking storage, so tasks you add are lost when you close this tab.
      </Banner>,
    )
  }

  if (status.issue && status.issue !== 'conflict') {
    const canRetry = status.mode === 'ready' && !status.conflict && status.dirty
    const retry = canRetry && (
      <Button size="sm" variant="primary" disabled={status.busy} onClick={store.retrySave}>
        Try saving again
      </Button>
    )
    const messages: Record<Exclude<typeof status.issue, 'conflict'>, [string, string]> = {
      quota: [
        'Browser storage is full, so your latest changes aren’t saved.',
        'They’re kept in this tab while it stays open.',
      ],
      'no-lock': [
        'This browser can’t save safely while other DayFlow tabs might be open.',
        'Your changes are kept in this tab but are not saved.',
      ],
      unavailable: [
        'Your browser stopped DayFlow from saving.',
        'Your changes are kept in this tab only.',
      ],
      'too-large': [
        'Your tasks are too large to save.',
        'Shorten long notes or delete tasks you no longer need, then try again.',
      ],
      'backup-failed': [
        'DayFlow couldn’t store a backup copy first, so nothing was replaced.',
        'Free up browser storage and try again.',
      ],
      error: ['Saving failed unexpectedly.', 'Your changes are kept in this tab.'],
    }
    const [title, body] = messages[status.issue]
    banners.push(
      <Banner
        key="issue"
        tone="danger"
        urgent
        title={title}
        actions={
          (retry || status.issue === 'no-lock') && (
            <>
              {retry}
              {status.issue === 'no-lock' && (
                <Button size="sm" disabled={status.busy} onClick={() => setPending('load-latest')}>
                  Reload saved tasks
                </Button>
              )}
            </>
          )
        }
      >
        {body}
      </Banner>,
    )
  }

  return (
    <>
      {banners}

      <ConfirmDialog
        open={pending === 'load-latest'}
        title="Load the latest saved tasks?"
        confirmLabel="Load latest saved tasks"
        tone="primary"
        busy={status.busy}
        onCancel={() => setPending(null)}
        onConfirm={() => void run(store.loadLatest)}
      >
        <p>
          This tab’s unsaved changes are first stored as a backup copy in this browser. Then the
          tasks on screen are replaced by the latest saved tasks.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={pending === 'keep-mine'}
        title="Keep this tab’s version?"
        confirmLabel="Keep this tab’s version"
        tone="primary"
        busy={status.busy}
        onCancel={() => setPending(null)}
        onConfirm={() => void run(store.keepThisVersion)}
      >
        <p>
          The tasks saved by the other tab are first stored as a backup copy in this browser. Then
          they are replaced by the tasks in this tab. Other open DayFlow tabs will need to load the
          latest tasks.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={pending === 'start-fresh'}
        title="Start with an empty list?"
        confirmLabel="Start with an empty list"
        busy={status.busy}
        onCancel={() => setPending(null)}
        onConfirm={() => void run(store.startFresh)}
      >
        <p>
          The unreadable data is first stored as a backup copy in this browser. If the backup can’t
          be stored, nothing is changed. DayFlow can’t open the backup itself.
        </p>
      </ConfirmDialog>
    </>
  )
}
