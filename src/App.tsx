import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react'
import { AppShell } from './components/layout/AppShell.tsx'
import { TaskDialog, type TaskDialogState } from './components/tasks/TaskDialog.tsx'
import { DEFAULT_FILTERS } from './components/tasks/TaskToolbar.tsx'
import { ConfirmDialog } from './components/ui/ConfirmDialog.tsx'
import { StatusBanner } from './components/ui/StatusBanner.tsx'
import { Toast, type ToastMessage } from './components/ui/Toast.tsx'
import { addDays, minutesOfDay, toDateKey } from './lib/dates.ts'
import { LIMITS } from './lib/schemas.ts'
import { listCategories, selectViewCounts } from './lib/selectors.ts'
import { AllTasksView } from './pages/AllTasksView.tsx'
import { CompletedView } from './pages/CompletedView.tsx'
import { TodayView } from './pages/TodayView.tsx'
import { UpcomingView } from './pages/UpcomingView.tsx'
import type { ViewProps } from './pages/shared.tsx'
import { TaskStoreProvider, useTaskStore, type DispatchOutcome } from './state/TaskStore.tsx'
import type { TaskAction } from './state/taskActions.ts'
import { useNow } from './state/useNow.ts'
import { useTheme } from './state/useTheme.ts'
import type { Task, TaskFilters, TaskInput, ViewId } from './types/task.ts'

export default function App() {
  return (
    <TaskStoreProvider>
      <DayFlow />
    </TaskStoreProvider>
  )
}

const VIEWS: Record<ViewId, (props: ViewProps) => JSX.Element> = {
  today: TodayView,
  upcoming: UpcomingView,
  all: AllTasksView,
  completed: CompletedView,
}

function DayFlow() {
  const store = useTaskStore()
  const { preference, setPreference } = useTheme()
  const now = useNow()
  const todayKey = toDateKey(now)
  const nowMinutes = minutesOfDay(now)

  const [view, setView] = useState<ViewId>('today')
  const [filters, setFilters] = useState<TaskFilters>(DEFAULT_FILTERS)
  const [dialog, setDialog] = useState<TaskDialogState>({ mode: 'closed' })
  const [pendingDelete, setPendingDelete] = useState<Task | null>(null)
  const [deleteAllOpen, setDeleteAllOpen] = useState(false)
  const [alsoBackups, setAlsoBackups] = useState(false)
  const [deletingAll, setDeletingAll] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const toastId = useRef(0)

  const notify = useCallback((text: string) => {
    toastId.current += 1
    setToast({ id: toastId.current, text })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  // Move focus to the new view's heading so keyboard and screen-reader users land in context.
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    document.getElementById('view-heading')?.focus()
    window.scrollTo({ top: 0 })
  }, [view])

  const categories = useMemo(() => listCategories(store.tasks), [store.tasks])
  const counts = useMemo(() => selectViewCounts(store.tasks, todayKey), [store.tasks, todayKey])

  /**
   * Applies a task change. The toast waits for the save: it confirms the
   * action only if it reached storage, and says so plainly if it didn't.
   */
  const run = useCallback(
    (action: TaskAction, done: string): DispatchOutcome => {
      const { outcome, persisted } = store.dispatch(action)
      if (outcome === 'blocked') notify('Editing is paused. See the message at the top of the page.')
      else if (outcome === 'limit') notify(`DayFlow keeps up to ${LIMITS.maxTasks.toLocaleString()} tasks.`)
      if (persisted) {
        void persisted.then((saved) =>
          notify(saved === 'saved' ? done : `${done} in this tab, but not saved.`),
        )
      }
      return outcome
    },
    [notify, store],
  )

  const openCreate = useCallback(() => {
    if (!store.canEdit) return
    const defaultDueDate =
      view === 'today' ? todayKey : view === 'upcoming' ? addDays(todayKey, 1) : null
    setDialog({ mode: 'create', defaultDueDate })
  }, [store.canEdit, todayKey, view])

  const handleSubmit = (input: TaskInput, state: TaskDialogState) => {
    if (state.mode === 'closed') return
    const outcome =
      state.mode === 'create'
        ? run({ type: 'add', input }, 'Task added')
        : run({ type: 'update', id: state.task.id, input }, 'Task updated')
    // Keep the form open if the change was refused, so nothing typed is lost.
    if (outcome !== 'blocked' && outcome !== 'limit') setDialog({ mode: 'closed' })
  }

  const viewProps: ViewProps = {
    tasks: store.tasks,
    now,
    todayKey,
    nowMinutes,
    canEdit: store.canEdit,
    filters,
    onFiltersChange: setFilters,
    categories,
    onAdd: openCreate,
    onToggle: (task) =>
      run(
        { type: 'setCompleted', id: task.id, completed: !task.completed },
        task.completed ? 'Task reopened' : 'Marked done',
      ),
    onEdit: (task) => {
      if (store.canEdit) setDialog({ mode: 'edit', task })
    },
    onDelete: (task) => {
      if (store.canEdit) setPendingDelete(task)
    },
  }

  const taskCount = store.tasks.length
  const backupCount = store.status.backupCount
  const ActiveView = VIEWS[view]

  const confirmDeleteAll = async () => {
    setDeletingAll(true)
    const result = await store.deleteAll(alsoBackups || taskCount === 0)
    setDeletingAll(false)
    setDeleteAllOpen(false)
    setAlsoBackups(false)
    notify(
      result === 'blocked'
        ? 'Tasks weren’t deleted. See the message at the top of the page.'
        : taskCount === 0
          ? result === 'saved'
            ? 'Recovery backups deleted'
            : 'Recovery backups weren’t deleted.'
          : result === 'saved'
            ? 'All tasks deleted'
            : 'All tasks deleted in this tab, but not saved.',
    )
  }

  return (
    <AppShell
      view={view}
      onViewChange={setView}
      counts={counts}
      canEdit={store.canEdit}
      onAdd={openCreate}
      theme={preference}
      onThemeChange={setPreference}
      onDeleteAll={() => setDeleteAllOpen(true)}
      deleteAllDisabled={!store.canEdit || (taskCount === 0 && backupCount === 0)}
    >
      <StatusBanner />
      <ActiveView {...viewProps} />

      <TaskDialog
        state={dialog}
        todayKey={todayKey}
        categories={categories}
        onClose={() => setDialog({ mode: 'closed' })}
        onSubmit={handleSubmit}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this task?"
        confirmLabel="Delete task"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) run({ type: 'remove', id: pendingDelete.id }, 'Task deleted')
          setPendingDelete(null)
        }}
      >
        <p className="break-words">
          “{pendingDelete?.title}” will be removed from this browser. This can’t be undone.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={deleteAllOpen}
        title={taskCount > 0 ? `Delete all ${taskCount} tasks?` : 'Delete recovery backups?'}
        confirmLabel={taskCount > 0 ? 'Delete all tasks' : 'Delete backups'}
        busy={deletingAll}
        onCancel={() => {
          setDeleteAllOpen(false)
          setAlsoBackups(false)
        }}
        onConfirm={() => void confirmDeleteAll()}
      >
        {taskCount > 0 ? (
          <p>
            Every task is removed from this browser. This can’t be undone. Your theme setting is
            kept
            {backupCount > 0 ? ', and so are DayFlow’s recovery backups unless you choose below.' : '.'}
          </p>
        ) : (
          <p>
            There are no tasks, but {backupCount} recovery{' '}
            {backupCount === 1 ? 'backup is' : 'backups are'} stored in this browser. They are
            removed permanently.
          </p>
        )}
        <p className="text-muted">
          Deleting data in a browser doesn’t guarantee it’s securely erased from the device. Copies
          can remain on disk, in device or browser backups, or in DayFlow’s recovery backups.
        </p>
        {taskCount > 0 && backupCount > 0 && (
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={alsoBackups}
              onChange={(e) => setAlsoBackups(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[var(--danger)]"
            />
            <span>
              Also delete {backupCount} recovery {backupCount === 1 ? 'backup' : 'backups'}
            </span>
          </label>
        )}
      </ConfirmDialog>

      <Toast toast={toast} />
    </AppShell>
  )
}
