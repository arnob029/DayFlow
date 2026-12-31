import { LIMITS } from '../lib/schemas.ts'
import type { Task, TaskInput } from '../types/task.ts'

export type TaskAction =
  | { type: 'add'; input: TaskInput }
  | { type: 'update'; id: string; input: TaskInput }
  | { type: 'setCompleted'; id: string; completed: boolean }
  | { type: 'remove'; id: string }
  | { type: 'removeAll' }

export interface ActionContext {
  now: string
  newId: () => string
}

/** Pure task reducer. Returns the same array when nothing changes. */
export function applyTaskAction(
  tasks: readonly Task[],
  action: TaskAction,
  ctx: ActionContext,
): readonly Task[] {
  switch (action.type) {
    case 'add': {
      if (tasks.length >= LIMITS.maxTasks) return tasks
      const task: Task = {
        id: ctx.newId(),
        ...action.input,
        completed: false,
        completedAt: null,
        createdAt: ctx.now,
        updatedAt: ctx.now,
      }
      return [...tasks, task]
    }
    case 'update': {
      let changed = false
      const next = tasks.map((t) => {
        if (t.id !== action.id) return t
        changed = true
        return { ...t, ...action.input, updatedAt: ctx.now }
      })
      return changed ? next : tasks
    }
    case 'setCompleted': {
      let changed = false
      const next = tasks.map((t) => {
        if (t.id !== action.id || t.completed === action.completed) return t
        changed = true
        return {
          ...t,
          completed: action.completed,
          completedAt: action.completed ? ctx.now : null,
          updatedAt: ctx.now,
        }
      })
      return changed ? next : tasks
    }
    case 'remove': {
      const next = tasks.filter((t) => t.id !== action.id)
      return next.length === tasks.length ? tasks : next
    }
    case 'removeAll':
      return tasks.length === 0 ? tasks : []
  }
}
