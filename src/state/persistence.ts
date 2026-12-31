import type { SaveResult, TaskRepository } from '../data/taskRepository.ts'
import type { Task } from '../types/task.ts'

/**
 * What happened to an in-memory change when the app tried to save it:
 * saved       – written to browser storage
 * not-saved   – kept in this tab only (write failed, refused or paused)
 * memory-only – this browser offers no storage, so nothing can be saved
 */
export type PersistOutcome = 'saved' | 'not-saved' | 'memory-only'

export interface SyncState {
  /** The stored string this tab last loaded or wrote. */
  lastRaw: string | null
  /** The task array that was last written successfully. */
  lastSavedTasks: readonly Task[]
}

/**
 * Saves the latest in-memory snapshot (one step of the save queue) and reports
 * whether it reached storage. `blocked` is true while editing is paused
 * (another tab changed the data, or recovery is pending): nothing is written.
 */
export async function saveSnapshot(
  repo: TaskRepository,
  snapshot: readonly Task[],
  sync: SyncState,
  blocked: boolean,
): Promise<{ outcome: PersistOutcome; result: SaveResult | null }> {
  if (!repo.available) return { outcome: 'memory-only', result: null }
  if (blocked) return { outcome: 'not-saved', result: null }
  // An earlier queued save already wrote this exact snapshot (changes coalesce).
  if (snapshot === sync.lastSavedTasks) return { outcome: 'saved', result: null }
  const result = await repo.save(snapshot, { expectedRaw: sync.lastRaw })
  return { outcome: result.ok ? 'saved' : 'not-saved', result }
}
