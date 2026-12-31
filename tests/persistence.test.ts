import { describe, expect, it } from 'vitest'
import { TASKS_KEY, createTaskRepository, type LockRunner } from '../src/data/taskRepository.ts'
import { saveSnapshot, type SyncState } from '../src/state/persistence.ts'
import { MemoryStorage, makeTask, sharedLock } from './helpers.ts'

const fresh = (): SyncState => ({ lastRaw: null, lastSavedTasks: [] })

function setup(lock: LockRunner | null = sharedLock()) {
  const storage = new MemoryStorage()
  const repo = createTaskRepository({ storage, runExclusive: lock })
  return { storage, repo }
}

describe('save outcome reported to the UI', () => {
  it('reports "saved" only after the change is written', async () => {
    const { storage, repo } = setup()
    const tasks = [makeTask({ title: 'Buy milk' })]
    const { outcome, result } = await saveSnapshot(repo, tasks, fresh(), false)
    expect(outcome).toBe('saved')
    expect(result?.ok).toBe(true)
    expect(repo.load().tasks).toEqual(tasks)
    expect(storage.getItem(TASKS_KEY)).not.toBeNull()
  })

  it('reports "not-saved" when storage is full, keeping the earlier saved data', async () => {
    const { storage, repo } = setup()
    const first = await saveSnapshot(repo, [makeTask()], fresh(), false)
    if (!first.result?.ok) throw new Error('setup failed')
    const savedRaw = first.result.raw
    storage.quotaChars = storage.usedChars() + 5

    const added = [makeTask(), makeTask({ title: 'Added while storage is full' })]
    const { outcome, result } = await saveSnapshot(
      repo,
      added,
      { lastRaw: savedRaw, lastSavedTasks: [] },
      false,
    )
    expect(outcome).toBe('not-saved')
    expect(result).toEqual({ ok: false, reason: 'quota' })
    expect(storage.getItem(TASKS_KEY)).toBe(savedRaw)
  })

  it('reports "not-saved" when another tab changed the data first', async () => {
    const { repo } = setup()
    const other = await saveSnapshot(repo, [makeTask({ title: 'Other tab' })], fresh(), false)
    expect(other.outcome).toBe('saved')
    // This tab still believes storage is empty.
    const { outcome, result } = await saveSnapshot(repo, [makeTask()], fresh(), false)
    expect(outcome).toBe('not-saved')
    expect(result).toEqual({ ok: false, reason: 'conflict' })
  })

  it('reports "not-saved" without a cross-tab lock, and writes nothing', async () => {
    const { storage, repo } = setup(null)
    const { outcome } = await saveSnapshot(repo, [makeTask()], fresh(), false)
    expect(outcome).toBe('not-saved')
    expect(storage.setCalls).toBe(0)
  })

  it('reports "not-saved" while editing is paused, and writes nothing', async () => {
    const { storage, repo } = setup()
    const { outcome, result } = await saveSnapshot(repo, [makeTask()], fresh(), true)
    expect(outcome).toBe('not-saved')
    expect(result).toBeNull()
    expect(storage.setCalls).toBe(0)
  })

  it('reports "memory-only" when the browser offers no storage', async () => {
    const repo = createTaskRepository({ storage: null, runExclusive: sharedLock() })
    const { outcome } = await saveSnapshot(repo, [makeTask()], fresh(), false)
    expect(outcome).toBe('memory-only')
  })

  it('reports "saved" for a change already written by an earlier queued save', async () => {
    const { storage, repo } = setup()
    const tasks = [makeTask()]
    const first = await saveSnapshot(repo, tasks, fresh(), false)
    if (!first.result?.ok) throw new Error('setup failed')
    const writes = storage.setCalls
    const again = await saveSnapshot(
      repo,
      tasks,
      { lastRaw: first.result.raw, lastSavedTasks: tasks },
      false,
    )
    expect(again).toEqual({ outcome: 'saved', result: null })
    expect(storage.setCalls).toBe(writes)
  })
})
