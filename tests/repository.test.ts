import { describe, expect, it } from 'vitest'
import {
  ANY_STORED,
  BACKUP_PREFIX,
  TASKS_KEY,
  THEME_KEY,
  createTaskRepository,
  serializeEnvelope,
  type LockRunner,
  type TaskRepository,
} from '../src/data/taskRepository.ts'
import { LIMITS } from '../src/lib/schemas.ts'
import { MemoryStorage, makeTask, sharedLock } from './helpers.ts'

function repoFor(storage: MemoryStorage | null, lock: LockRunner | null = sharedLock()): TaskRepository {
  return createTaskRepository({ storage, runExclusive: lock })
}

function backups(storage: MemoryStorage): [string, string][] {
  return [...storage.snapshot()].filter(([k]) => k.startsWith(BACKUP_PREFIX))
}

describe('loading', () => {
  it('starts empty without writing anything', () => {
    const storage = new MemoryStorage()
    expect(repoFor(storage).load()).toMatchObject({ kind: 'empty', tasks: [] })
    expect(storage.setCalls).toBe(0)
  })

  it('round-trips saved tasks', async () => {
    const storage = new MemoryStorage()
    const tasks = [makeTask({ dueDate: '2026-12-24', dueTime: '08:15' }), makeTask()]
    const result = await repoFor(storage).save(tasks, { expectedRaw: null })
    expect(result.ok).toBe(true)
    const loaded = repoFor(storage).load()
    expect(loaded.kind).toBe('valid')
    expect(loaded.tasks).toEqual(tasks)
  })

  it('reports unavailable storage', () => {
    const storage = new MemoryStorage()
    storage.failGet = true
    expect(repoFor(storage).load().kind).toBe('unavailable')
    expect(repoFor(null).load().kind).toBe('unavailable')
  })

  it('treats unreadable JSON as corrupt and leaves it untouched', () => {
    const storage = new MemoryStorage()
    storage.setItem(TASKS_KEY, '{not json')
    const result = repoFor(storage).load()
    expect(result).toMatchObject({ kind: 'corrupt', raw: '{not json' })
    expect(storage.getItem(TASKS_KEY)).toBe('{not json')
    expect(backups(storage)).toHaveLength(0)
  })

  it('treats unknown formats and oversized data as corrupt', () => {
    const storage = new MemoryStorage()
    storage.setItem(TASKS_KEY, JSON.stringify({ version: 2, revision: 1, tasks: [] }))
    expect(repoFor(storage).load().kind).toBe('corrupt')
    storage.setItem(TASKS_KEY, 'x'.repeat(LIMITS.maxStoredChars + 1))
    expect(repoFor(storage).load().kind).toBe('corrupt')
  })

  it('recovers valid records from partly invalid data and explains the rest', () => {
    const storage = new MemoryStorage()
    const good1 = makeTask()
    const good2 = makeTask()
    const raw = JSON.stringify({
      version: 1,
      revision: 3,
      tasks: [good1, { ...makeTask(), dueDate: '2026-02-30' }, good2, good1, 'nonsense'],
    })
    storage.setItem(TASKS_KEY, raw)
    const result = repoFor(storage).load()
    expect(result.kind).toBe('partial')
    if (result.kind !== 'partial') return
    expect(result.tasks).toEqual([good1, good2])
    expect(result.total).toBe(5)
    expect(result.invalid).toBe(3)
    expect(result.reasons).toEqual(
      expect.arrayContaining(['invalid due date', 'duplicate task', 'not a task record']),
    )
    expect(storage.getItem(TASKS_KEY)).toBe(raw) // nothing changed by loading
  })
})

describe('recovery writes', () => {
  it('backs up the original raw value (verified) before replacing it', async () => {
    const storage = new MemoryStorage()
    storage.setItem(TASKS_KEY, '{not json')
    const repo = repoFor(storage)
    const loaded = repo.load()
    const result = await repo.save([], { expectedRaw: loaded.raw, backupReason: 'before-starting-fresh' })
    expect(result.ok).toBe(true)
    const saved = backups(storage)
    expect(saved).toHaveLength(1)
    expect(saved[0]?.[1]).toBe('{not json')
    expect(repo.load()).toMatchObject({ kind: 'valid', tasks: [] })
  })

  it('does not overwrite the original if the backup cannot be stored', async () => {
    const storage = new MemoryStorage()
    const original = '{not json but long enough to need space}'
    storage.setItem(TASKS_KEY, original)
    storage.quotaChars = storage.usedChars() + 10 // no room for a backup copy
    const repo = repoFor(storage)
    const result = await repo.save([], { expectedRaw: original, backupReason: 'before-starting-fresh' })
    expect(result).toEqual({ ok: false, reason: 'backup-failed' })
    expect(storage.getItem(TASKS_KEY)).toBe(original)
    expect(backups(storage)).toHaveLength(0)
  })
})

describe('write failures', () => {
  it('reports a full quota and keeps the previous saved data', async () => {
    const storage = new MemoryStorage()
    const repo = repoFor(storage)
    const first = await repo.save([makeTask()], { expectedRaw: null })
    if (!first.ok) throw new Error('setup failed')
    storage.quotaChars = storage.usedChars() + 5
    const result = await repo.save([makeTask(), makeTask()], { expectedRaw: first.raw })
    expect(result).toEqual({ ok: false, reason: 'quota' })
    expect(storage.getItem(TASKS_KEY)).toBe(first.raw)
  })

  it('reports blocked writes', async () => {
    const storage = new MemoryStorage()
    storage.failSet = true
    expect(await repoFor(storage).save([makeTask()], { expectedRaw: null })).toEqual({
      ok: false,
      reason: 'unavailable',
    })
  })

  it('refuses task lists over the limit', async () => {
    const storage = new MemoryStorage()
    const many = Array.from({ length: LIMITS.maxTasks + 1 }, () => makeTask())
    expect(await repoFor(storage).save(many, { expectedRaw: null })).toEqual({ ok: false, reason: 'too-large' })
    expect(storage.setCalls).toBe(0)
  })
})

describe('cross-tab safety', () => {
  it('never writes without a lock (Web Locks unavailable)', async () => {
    const storage = new MemoryStorage()
    const repo = repoFor(storage, null)
    expect(await repo.save([makeTask()], { expectedRaw: null })).toEqual({ ok: false, reason: 'no-lock' })
    expect(storage.setCalls).toBe(0)
    expect(storage.length).toBe(0)
  })

  it('never writes when the lock request fails', async () => {
    const storage = new MemoryStorage()
    const failingLock: LockRunner = () => Promise.reject(new Error('lock unavailable'))
    const repo = repoFor(storage, failingLock)
    expect(await repo.save([makeTask()], { expectedRaw: null })).toEqual({ ok: false, reason: 'no-lock' })
    expect(storage.setCalls).toBe(0)
  })

  it('blocks a stale tab from overwriting another tab’s newer save', async () => {
    const storage = new MemoryStorage()
    const lock = sharedLock()
    const seed = await repoFor(storage, lock).save([makeTask({ title: 'Original' })], { expectedRaw: null })
    if (!seed.ok) throw new Error('setup failed')

    const tabA = repoFor(storage, lock)
    const tabB = repoFor(storage, lock)
    const loadedA = tabA.load()
    const loadedB = tabB.load()

    const aTasks = [...loadedA.tasks, makeTask({ title: 'Added in tab A' })]
    const saveA = await tabA.save(aTasks, { expectedRaw: loadedA.raw })
    expect(saveA.ok).toBe(true)

    const bTasks = [...loadedB.tasks, makeTask({ title: 'Added in tab B' })]
    const saveB = await tabB.save(bTasks, { expectedRaw: loadedB.raw })
    expect(saveB).toEqual({ ok: false, reason: 'conflict' })

    // Tab A's update survives intact.
    expect(repoFor(storage, lock).load().tasks.map((t) => t.title)).toEqual(['Original', 'Added in tab A'])
  })

  it('lets only one of two simultaneous saves win', async () => {
    const storage = new MemoryStorage()
    const lock = sharedLock()
    const tabA = repoFor(storage, lock)
    const tabB = repoFor(storage, lock)
    const [a, b] = await Promise.all([
      tabA.save([makeTask({ title: 'A' })], { expectedRaw: null }),
      tabB.save([makeTask({ title: 'B' })], { expectedRaw: null }),
    ])
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1)
    expect([a, b].find((r) => !r.ok)).toEqual({ ok: false, reason: 'conflict' })
  })

  it('“Keep this tab’s version” backs up the other tab’s data first', async () => {
    const storage = new MemoryStorage()
    const lock = sharedLock()
    const tabA = repoFor(storage, lock)
    const saveA = await tabA.save([makeTask({ title: 'From A' })], { expectedRaw: null })
    if (!saveA.ok) throw new Error('setup failed')

    const tabB = repoFor(storage, lock)
    const result = await tabB.save([makeTask({ title: 'From B' })], {
      expectedRaw: ANY_STORED,
      backupReason: 'replaced-by-other-tab',
    })
    expect(result.ok).toBe(true)
    expect(backups(storage).map(([, v]) => v)).toEqual([saveA.raw])
  })

  it('“Load latest” can back up this tab’s unsaved version first', () => {
    const storage = new MemoryStorage()
    const repo = repoFor(storage)
    const unsaved = [makeTask({ title: 'Unsaved in this tab' })]
    const key = repo.backup(serializeEnvelope(unsaved, 0), 'unsaved-tab')
    expect(key).not.toBeNull()
    expect(storage.getItem(key ?? '')).toBe(serializeEnvelope(unsaved, 0))
    expect(repo.listBackups()).toEqual([key])
  })

  it('increments the stored revision on every write', async () => {
    const storage = new MemoryStorage()
    const repo = repoFor(storage)
    const r1 = await repo.save([], { expectedRaw: null })
    if (!r1.ok) throw new Error('setup failed')
    const r2 = await repo.save([makeTask()], { expectedRaw: r1.raw })
    if (!r2.ok) throw new Error('setup failed')
    expect(JSON.parse(r1.raw).revision).toBe(1)
    expect(JSON.parse(r2.raw).revision).toBe(2)
  })
})

describe('delete all', () => {
  it('keeps the theme and recovery backups unless backups are deleted explicitly', async () => {
    const storage = new MemoryStorage()
    storage.setItem(THEME_KEY, 'dark')
    const repo = repoFor(storage)
    const first = await repo.save([makeTask(), makeTask()], { expectedRaw: null })
    if (!first.ok) throw new Error('setup failed')
    repo.backup('{"old":true}', 'unsaved-tab')

    const cleared = await repo.save([], { expectedRaw: first.raw })
    expect(cleared.ok).toBe(true)
    expect(repo.load().tasks).toEqual([])
    expect(storage.getItem(THEME_KEY)).toBe('dark')
    expect(repo.listBackups()).toHaveLength(1)

    expect(repo.deleteBackups()).toBe(1)
    expect(repo.listBackups()).toHaveLength(0)
    expect(storage.getItem(THEME_KEY)).toBe('dark')
  })
})
