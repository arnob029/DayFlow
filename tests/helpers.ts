import type { LockRunner } from '../src/data/taskRepository.ts'
import type { Task } from '../src/types/task.ts'

/** In-memory Storage with switchable failures and a character quota. */
export class MemoryStorage implements Storage {
  [name: string]: unknown
  private map = new Map<string, string>()
  quotaChars = Number.POSITIVE_INFINITY
  failGet = false
  failSet = false
  setCalls = 0

  get length(): number {
    return this.map.size
  }
  clear(): void {
    this.map.clear()
  }
  getItem(key: string): string | null {
    if (this.failGet) throw new DOMException('Access denied', 'SecurityError')
    return this.map.get(key) ?? null
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null
  }
  removeItem(key: string): void {
    this.map.delete(key)
  }
  setItem(key: string, value: string): void {
    this.setCalls += 1
    if (this.failSet) throw new DOMException('Access denied', 'SecurityError')
    let used = 0
    for (const [k, v] of this.map) if (k !== key) used += k.length + v.length
    if (used + key.length + value.length > this.quotaChars) {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    }
    this.map.set(key, String(value))
  }
  usedChars(): number {
    let used = 0
    for (const [k, v] of this.map) used += k.length + v.length
    return used
  }
  snapshot(): Map<string, string> {
    return new Map(this.map)
  }
}

/** One exclusive lock shared by every "tab" that uses it (like navigator.locks). */
export function sharedLock(): LockRunner {
  let chain: Promise<unknown> = Promise.resolve()
  return <T,>(fn: () => T): Promise<T> => {
    const result = chain.then(fn)
    chain = result.then(
      () => undefined,
      () => undefined,
    )
    return result
  }
}

let counter = 0
export function makeTask(overrides: Partial<Task> = {}): Task {
  counter += 1
  const id = overrides.id ?? `task-${String(counter).padStart(4, '0')}-abcd`
  const completed = overrides.completed ?? false
  return {
    id,
    title: `Task ${counter}`,
    description: '',
    priority: 'medium',
    category: '',
    dueDate: null,
    dueTime: null,
    completed,
    completedAt: completed ? '2026-12-24T10:00:00.000Z' : null,
    createdAt: `2026-12-01T09:00:${String(counter % 60).padStart(2, '0')}.000Z`,
    updatedAt: '2026-12-01T09:00:00.000Z',
    ...overrides,
  }
}
