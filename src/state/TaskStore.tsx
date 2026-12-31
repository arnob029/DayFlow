import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  ANY_STORED,
  TASKS_KEY,
  createTaskRepository,
  getBrowserStorage,
  getWebLocksRunner,
  serializeEnvelope,
  type LoadResult,
  type SaveFailure,
  type TaskRepository,
} from '../data/taskRepository.ts'
import type { Task } from '../types/task.ts'
import { saveSnapshot, type PersistOutcome } from './persistence.ts'
import { applyTaskAction, type TaskAction } from './taskActions.ts'

/**
 * ready       – normal editing and saving
 * partial     – some stored records were invalid; read-only until the user decides
 * corrupt     – stored data unreadable; read-only until the user decides
 * readonly    – user chose to leave saved data untouched for this session
 * unavailable – browser storage blocked; tasks live in memory only
 */
export type StoreMode = 'ready' | 'partial' | 'corrupt' | 'readonly' | 'unavailable'

export type DispatchOutcome = 'ok' | 'blocked' | 'unchanged' | 'limit'

export interface DispatchResult {
  outcome: DispatchOutcome
  /** For applied changes: settles once the save attempt finishes. */
  persisted: Promise<PersistOutcome> | null
}

export interface PersistenceStatus {
  mode: StoreMode
  loadInfo: LoadResult
  /** Another tab changed the stored tasks after this tab last loaded or saved them. */
  conflict: boolean
  /** In-memory tasks differ from what is saved. */
  dirty: boolean
  issue: SaveFailure | null
  busy: boolean
  backupCount: number
}

interface TaskStoreValue {
  tasks: readonly Task[]
  canEdit: boolean
  status: PersistenceStatus
  dispatch: (action: TaskAction) => DispatchResult
  retrySave: () => void
  loadLatest: () => Promise<boolean>
  keepThisVersion: () => Promise<boolean>
  keepRecovered: () => Promise<boolean>
  startFresh: () => Promise<boolean>
  leaveUntouched: () => void
  deleteAll: (alsoBackups: boolean) => Promise<PersistOutcome | 'blocked'>
}

const TaskStoreContext = createContext<TaskStoreValue | null>(null)

function modeFor(result: LoadResult): StoreMode {
  switch (result.kind) {
    case 'empty':
    case 'valid':
      return 'ready'
    case 'partial':
      return 'partial'
    case 'corrupt':
      return 'corrupt'
    case 'unavailable':
      return 'unavailable'
  }
}

export function TaskStoreProvider({
  children,
  repository,
}: {
  children: ReactNode
  repository?: TaskRepository
}) {
  const [repo] = useState<TaskRepository>(
    () =>
      repository ??
      createTaskRepository({ storage: getBrowserStorage(), runExclusive: getWebLocksRunner() }),
  )
  const [initial] = useState<LoadResult>(() => repo.load())

  const [tasks, setTasks] = useState<readonly Task[]>(initial.tasks)
  const [loadInfo, setLoadInfo] = useState<LoadResult>(initial)
  const [mode, setModeState] = useState<StoreMode>(() => modeFor(initial))
  const [conflict, setConflictState] = useState(false)
  const [dirty, setDirtyState] = useState(false)
  const [issue, setIssue] = useState<SaveFailure | null>(null)
  const [busy, setBusy] = useState(false)
  const [backupCount, setBackupCount] = useState(() => repo.listBackups().length)

  // Refs mirror state for use inside async callbacks.
  const tasksRef = useRef<readonly Task[]>(initial.tasks)
  const lastRawRef = useRef<string | null>(initial.raw)
  const lastSavedTasksRef = useRef<readonly Task[]>(initial.tasks)
  const modeRef = useRef<StoreMode>(modeFor(initial))
  const conflictRef = useRef(false)
  const dirtyRef = useRef(false)
  const chainRef = useRef<Promise<unknown>>(Promise.resolve())

  const setMode = useCallback((m: StoreMode) => {
    modeRef.current = m
    setModeState(m)
  }, [])
  const setConflict = useCallback((c: boolean) => {
    conflictRef.current = c
    setConflictState(c)
  }, [])
  const setDirty = useCallback((d: boolean) => {
    dirtyRef.current = d
    setDirtyState(d)
  }, [])
  const refreshBackups = useCallback(() => setBackupCount(repo.listBackups().length), [repo])

  const canEditNow = () =>
    (modeRef.current === 'ready' || modeRef.current === 'unavailable') && !conflictRef.current

  const resetFrom = useCallback(
    (result: LoadResult) => {
      tasksRef.current = result.tasks
      lastSavedTasksRef.current = result.tasks
      lastRawRef.current = result.raw
      setTasks(result.tasks)
      setLoadInfo(result)
      setMode(modeFor(result))
      setConflict(false)
      setDirty(false)
      setIssue(null)
      refreshBackups()
    },
    [refreshBackups, setConflict, setDirty, setMode],
  )

  /** Queues a conflict-checked save of the latest in-memory tasks. */
  const persist = useCallback((): Promise<PersistOutcome> => {
    if (!repo.available) return Promise.resolve('memory-only')
    const run = chainRef.current.then(async (): Promise<PersistOutcome> => {
      const snapshot = tasksRef.current
      const { outcome, result } = await saveSnapshot(
        repo,
        snapshot,
        { lastRaw: lastRawRef.current, lastSavedTasks: lastSavedTasksRef.current },
        conflictRef.current || modeRef.current !== 'ready',
      )
      if (result === null) {
        if (outcome === 'saved' && tasksRef.current === snapshot) setDirty(false)
      } else if (result.ok) {
        lastRawRef.current = result.raw
        lastSavedTasksRef.current = snapshot
        setIssue(null)
        if (tasksRef.current === snapshot) setDirty(false)
      } else if (result.reason === 'conflict') {
        setConflict(true)
      } else {
        setIssue(result.reason)
      }
      return outcome
    })
    chainRef.current = run.catch(() => null)
    return run.catch((): PersistOutcome => 'not-saved')
  }, [repo, setConflict, setDirty])

  const dispatch = useCallback(
    (action: TaskAction): DispatchResult => {
      if (!canEditNow()) return { outcome: 'blocked', persisted: null }
      const next = applyTaskAction(tasksRef.current, action, {
        now: new Date().toISOString(),
        newId: () => crypto.randomUUID(),
      })
      if (next === tasksRef.current) {
        return { outcome: action.type === 'add' ? 'limit' : 'unchanged', persisted: null }
      }
      tasksRef.current = next
      setTasks(next)
      setDirty(true)
      return { outcome: 'ok', persisted: persist() }
    },
    [persist, setDirty],
  )

  const retrySave = useCallback(() => {
    void persist()
  }, [persist])

  /** Explicitly reloads saved data. Unsaved work in this tab is backed up first. */
  const loadLatest = useCallback(async () => {
    setBusy(true)
    try {
      await chainRef.current
      if (dirtyRef.current && repo.available) {
        const key = repo.backup(serializeEnvelope(tasksRef.current, 0), 'unsaved-tab')
        if (key === null) {
          setIssue('backup-failed')
          return false
        }
      }
      resetFrom(repo.load())
      return true
    } finally {
      setBusy(false)
    }
  }, [repo, resetFrom])

  /** Explicitly writes this tab's version. The other tab's stored version is backed up first. */
  const keepThisVersion = useCallback(async () => {
    setBusy(true)
    try {
      await chainRef.current
      const snapshot = tasksRef.current
      const result = await repo.save(snapshot, {
        expectedRaw: ANY_STORED,
        backupReason: 'replaced-by-other-tab',
      })
      if (!result.ok) {
        setIssue(result.reason)
        return false
      }
      lastRawRef.current = result.raw
      lastSavedTasksRef.current = snapshot
      setConflict(false)
      setIssue(null)
      setDirty(tasksRef.current !== snapshot)
      refreshBackups()
      return true
    } finally {
      setBusy(false)
    }
  }, [repo, refreshBackups, setConflict, setDirty])

  /** Recovery write for partial/corrupt data: backs up the original raw value first. */
  const recoverWith = useCallback(
    async (next: readonly Task[], reason: string) => {
      if (loadInfo.raw === null) return false
      setBusy(true)
      try {
        const result = await repo.save(next, { expectedRaw: loadInfo.raw, backupReason: reason })
        if (!result.ok) {
          if (result.reason === 'conflict') setConflict(true)
          else setIssue(result.reason)
          return false
        }
        tasksRef.current = next
        lastSavedTasksRef.current = next
        lastRawRef.current = result.raw
        setTasks(next)
        setMode('ready')
        setIssue(null)
        setDirty(false)
        refreshBackups()
        return true
      } finally {
        setBusy(false)
      }
    },
    [loadInfo.raw, repo, refreshBackups, setConflict, setDirty, setMode],
  )

  const keepRecovered = useCallback(
    () => recoverWith(tasksRef.current, 'before-partial-recovery'),
    [recoverWith],
  )
  const startFresh = useCallback(() => recoverWith([], 'before-starting-fresh'), [recoverWith])
  const leaveUntouched = useCallback(() => setMode('readonly'), [setMode])

  const deleteAll = useCallback(
    async (alsoBackups: boolean): Promise<PersistOutcome | 'blocked'> => {
      if (!canEditNow()) return 'blocked'
      let outcome: PersistOutcome = repo.available ? 'saved' : 'memory-only'
      if (tasksRef.current.length > 0) {
        const { outcome: dispatched, persisted } = dispatch({ type: 'removeAll' })
        if (dispatched !== 'ok' || !persisted) return 'blocked'
        outcome = await persisted
      }
      // Backups are only removed once the cleared task list is safely saved.
      if (alsoBackups && outcome === 'saved') {
        repo.deleteBackups()
        refreshBackups()
      }
      return outcome
    },
    [dispatch, refreshBackups, repo],
  )

  // Another tab changed the data: warn, pause editing, never auto-replace.
  useEffect(() => {
    if (!repo.available) return
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== TASKS_KEY) {
        if (event.key.startsWith('dayflow:v1:backup:')) refreshBackups()
        return
      }
      try {
        if (event.storageArea !== window.localStorage) return
      } catch {
        return
      }
      if (event.key === null || event.newValue !== lastRawRef.current) setConflict(true)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [repo, refreshBackups, setConflict])

  const canEdit = (mode === 'ready' || mode === 'unavailable') && !conflict

  const value = useMemo<TaskStoreValue>(
    () => ({
      tasks,
      canEdit,
      status: { mode, loadInfo, conflict, dirty, issue, busy, backupCount },
      dispatch,
      retrySave,
      loadLatest,
      keepThisVersion,
      keepRecovered,
      startFresh,
      leaveUntouched,
      deleteAll,
    }),
    [
      tasks,
      canEdit,
      mode,
      loadInfo,
      conflict,
      dirty,
      issue,
      busy,
      backupCount,
      dispatch,
      retrySave,
      loadLatest,
      keepThisVersion,
      keepRecovered,
      startFresh,
      leaveUntouched,
      deleteAll,
    ],
  )

  return <TaskStoreContext.Provider value={value}>{children}</TaskStoreContext.Provider>
}

export function useTaskStore(): TaskStoreValue {
  const ctx = useContext(TaskStoreContext)
  if (!ctx) throw new Error('useTaskStore must be used inside TaskStoreProvider')
  return ctx
}
