import { LIMITS, StoredEnvelopeSchema, StoredTaskSchema } from '../lib/schemas.ts'
import type { Task } from '../types/task.ts'

// LocalStorage is persistent but NOT encrypted. Anyone with access to this
// browser profile (or any script running on this origin) can read it.

export const TASKS_KEY = 'dayflow:v1:tasks'
export const THEME_KEY = 'dayflow:v1:theme'
export const BACKUP_PREFIX = 'dayflow:v1:backup:'
export const LOCK_NAME = 'dayflow-tasks'

export type LoadResult =
  | { kind: 'empty'; tasks: Task[]; raw: null }
  | { kind: 'valid'; tasks: Task[]; raw: string }
  | {
      kind: 'partial'
      tasks: Task[]
      raw: string
      total: number
      invalid: number
      reasons: string[]
    }
  | { kind: 'corrupt'; tasks: Task[]; raw: string; reason: string }
  | { kind: 'unavailable'; tasks: Task[]; raw: null }

export type SaveFailure =
  | 'conflict'
  | 'no-lock'
  | 'quota'
  | 'unavailable'
  | 'too-large'
  | 'backup-failed'
  | 'error'

export type SaveResult =
  | { ok: true; raw: string; backupKey: string | null }
  | { ok: false; reason: SaveFailure }

/** Skip the "stored value unchanged" check (used only after an explicit user choice). */
export const ANY_STORED: unique symbol = Symbol('any-stored')

export interface SaveOptions {
  /** The stored string this tab last loaded or wrote; the write is refused if storage differs. */
  expectedRaw: string | null | typeof ANY_STORED
  /** When set, the current stored value is backed up (and verified) before it is replaced. */
  backupReason?: string
}

/** Runs a callback while holding an exclusive cross-tab lock. */
export type LockRunner = <T>(fn: () => T) => Promise<T>

export interface TaskRepository {
  readonly available: boolean
  load(): LoadResult
  save(tasks: readonly Task[], options: SaveOptions): Promise<SaveResult>
  /** Stores a verbatim copy; returns the backup key, or null if it could not be written and verified. */
  backup(raw: string, reason: string): string | null
  listBackups(): string[]
  deleteBackups(): number
}

export function serializeEnvelope(tasks: readonly Task[], revision: number): string {
  return JSON.stringify({ version: 1, revision, tasks })
}

const FIELD_REASONS: Record<string, string> = {
  id: 'invalid id',
  title: 'missing or invalid title',
  description: 'invalid notes',
  priority: 'invalid priority',
  category: 'invalid category',
  dueDate: 'invalid due date',
  dueTime: 'invalid due time',
  completed: 'invalid completion state',
  completedAt: 'inconsistent completion data',
  createdAt: 'invalid timestamps',
  updatedAt: 'invalid timestamps',
}

function describeIssue(issue: { code: string; path: PropertyKey[] } | undefined): string {
  if (!issue) return 'unreadable record'
  if (issue.code === 'unrecognized_keys') return 'unexpected fields'
  const field = issue.path[0]
  if (typeof field === 'string' && field in FIELD_REASONS) return FIELD_REASONS[field] ?? field
  return 'not a task record'
}

/** Parses a stored string. Pure: never writes anything. */
export function parseStored(raw: string): LoadResult {
  const corrupt = (reason: string): LoadResult => ({ kind: 'corrupt', tasks: [], raw, reason })
  if (raw.length > LIMITS.maxStoredChars) return corrupt('The saved data is larger than DayFlow allows.')
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return corrupt('The saved data is not valid JSON.')
  }
  const envelope = StoredEnvelopeSchema.safeParse(json)
  if (!envelope.success) return corrupt("The saved data isn't in a format DayFlow recognises.")

  const tasks: Task[] = []
  const ids = new Set<string>()
  const reasonCounts = new Map<string, number>()
  const note = (reason: string) => reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1)

  for (const record of envelope.data.tasks) {
    const parsed = StoredTaskSchema.safeParse(record)
    if (!parsed.success) {
      note(describeIssue(parsed.error.issues[0]))
      continue
    }
    if (ids.has(parsed.data.id)) {
      note('duplicate task')
      continue
    }
    ids.add(parsed.data.id)
    tasks.push(parsed.data)
  }

  const total = envelope.data.tasks.length
  if (tasks.length === total) return { kind: 'valid', tasks, raw }
  return {
    kind: 'partial',
    tasks,
    raw,
    total,
    invalid: total - tasks.length,
    reasons: [...reasonCounts.entries()].map(([r, n]) => (n > 1 ? `${r} (${n})` : r)),
  }
}

function readRevision(raw: string | null): number {
  if (raw === null) return 0
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value === 'object' && value !== null && 'revision' in value) {
      const rev = (value as { revision: unknown }).revision
      if (typeof rev === 'number' && Number.isInteger(rev) && rev >= 0) return rev
    }
  } catch {
    // Unreadable: start a new revision sequence.
  }
  return 0
}

function isQuotaError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const name = 'name' in error ? (error as { name: unknown }).name : undefined
  const code = 'code' in error ? (error as { code: unknown }).code : undefined
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22
}

export interface RepositoryOptions {
  storage: Storage | null
  runExclusive: LockRunner | null
  now?: () => Date
}

export function createTaskRepository({
  storage,
  runExclusive,
  now = () => new Date(),
}: RepositoryOptions): TaskRepository {
  function backup(raw: string, reason: string): string | null {
    if (!storage) return null
    const safeReason = reason.replace(/[^a-z-]/g, '').slice(0, 32) || 'backup'
    const base = `${BACKUP_PREFIX}${now().toISOString()}:${safeReason}`
    let key = base
    try {
      for (let n = 2; storage.getItem(key) !== null; n += 1) key = `${base}:${n}`
      storage.setItem(key, raw)
      if (storage.getItem(key) === raw) return key
    } catch {
      // Fall through to cleanup.
    }
    try {
      storage.removeItem(key)
    } catch {
      // Nothing more we can do; the original data is untouched either way.
    }
    return null
  }

  function writeLocked(tasks: readonly Task[], options: SaveOptions): SaveResult {
    if (!storage) return { ok: false, reason: 'unavailable' }
    let current: string | null
    try {
      current = storage.getItem(TASKS_KEY)
    } catch {
      return { ok: false, reason: 'unavailable' }
    }
    if (options.expectedRaw !== ANY_STORED && current !== options.expectedRaw) {
      return { ok: false, reason: 'conflict' }
    }
    const raw = serializeEnvelope(tasks, readRevision(current) + 1)
    if (raw.length > LIMITS.maxStoredChars) return { ok: false, reason: 'too-large' }

    let backupKey: string | null = null
    if (options.backupReason !== undefined && current !== null) {
      backupKey = backup(current, options.backupReason)
      if (backupKey === null) return { ok: false, reason: 'backup-failed' }
    }
    try {
      storage.setItem(TASKS_KEY, raw)
    } catch (error) {
      return { ok: false, reason: isQuotaError(error) ? 'quota' : 'unavailable' }
    }
    return { ok: true, raw, backupKey }
  }

  return {
    available: storage !== null,

    load(): LoadResult {
      if (!storage) return { kind: 'unavailable', tasks: [], raw: null }
      let raw: string | null
      try {
        raw = storage.getItem(TASKS_KEY)
      } catch {
        return { kind: 'unavailable', tasks: [], raw: null }
      }
      if (raw === null) return { kind: 'empty', tasks: [], raw: null }
      return parseStored(raw)
    },

    async save(tasks, options) {
      if (!storage) return { ok: false, reason: 'unavailable' }
      if (tasks.length > LIMITS.maxTasks) return { ok: false, reason: 'too-large' }
      // No unlocked writes, ever: without a cross-tab lock the write is refused.
      if (!runExclusive) return { ok: false, reason: 'no-lock' }
      let locked = false
      try {
        return await runExclusive(() => {
          locked = true
          try {
            return writeLocked(tasks, options)
          } catch {
            return { ok: false, reason: 'error' } as const
          }
        })
      } catch {
        return { ok: false, reason: locked ? 'error' : 'no-lock' }
      }
    },

    backup,

    listBackups() {
      if (!storage) return []
      const keys: string[] = []
      try {
        for (let i = 0; i < storage.length; i += 1) {
          const key = storage.key(i)
          if (key !== null && key.startsWith(BACKUP_PREFIX)) keys.push(key)
        }
      } catch {
        return []
      }
      return keys.sort()
    },

    deleteBackups() {
      if (!storage) return 0
      let removed = 0
      for (const key of this.listBackups()) {
        try {
          storage.removeItem(key)
          removed += 1
        } catch {
          // Keep going; report how many were removed.
        }
      }
      return removed
    },
  }
}

/** Returns window.localStorage, or null if the browser blocks access. Never writes. */
export function getBrowserStorage(): Storage | null {
  try {
    const storage = window.localStorage
    storage.getItem(TASKS_KEY)
    return storage
  } catch {
    return null
  }
}

/** Web Locks API runner, or null when the browser doesn't support it. */
export function getWebLocksRunner(): LockRunner | null {
  if (typeof navigator === 'undefined') return null
  const locks = (navigator as Navigator & { locks?: LockManager }).locks
  if (!locks || typeof locks.request !== 'function') return null
  return <T,>(fn: () => T): Promise<T> =>
    locks.request(LOCK_NAME, { mode: 'exclusive' }, () => fn()) as unknown as Promise<T>
}
