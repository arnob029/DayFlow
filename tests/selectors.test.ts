import { describe, expect, it } from 'vitest'
import {
  filterForView,
  filterTasks,
  groupUpcoming,
  isOverdue,
  isPastDueTimeToday,
  listCategories,
  selectCompleted,
  selectDoneToday,
  selectDueToday,
  selectOverdue,
  selectTodayProgress,
  selectUpcoming,
  selectViewCounts,
  sortTasks,
} from '../src/lib/selectors.ts'
import { applyTaskAction } from '../src/state/taskActions.ts'
import type { TaskFilters } from '../src/types/task.ts'
import { makeTask } from './helpers.ts'

const TODAY = '2026-12-24'

const overdue = makeTask({ title: 'Overdue report', dueDate: '2026-12-20', priority: 'high' })
const todayTimed = makeTask({ title: 'Dentist', dueDate: TODAY, dueTime: '09:00' })
const todayUntimed = makeTask({ title: 'Call mum', dueDate: TODAY, category: 'Home' })
const todayDone = makeTask({ title: 'Gym', dueDate: TODAY, completed: true })
const tomorrow = makeTask({ title: 'Wrap gifts', dueDate: '2026-12-25' })
const thisWeek = makeTask({ title: 'Return book', dueDate: '2026-12-30', description: 'Library on Elm St' })
const later = makeTask({ title: 'Renew passport', dueDate: '2027-01-15', category: 'Admin' })
const undated = makeTask({ title: 'Read novel' })
const oldDone = makeTask({ title: 'Old done', dueDate: '2026-12-01', completed: true, completedAt: '2026-12-01T10:00:00.000Z' })

const ALL = [overdue, todayTimed, todayUntimed, todayDone, tomorrow, thisWeek, later, undated, oldDone]
const ids = (ts: { id: string }[]) => ts.map((t) => t.id)

describe('Today / Overdue / Upcoming buckets', () => {
  it('puts each incomplete dated task in exactly one bucket', () => {
    const o = ids(selectOverdue(ALL, TODAY))
    const t = ids(selectDueToday(ALL, TODAY))
    const u = ids(selectUpcoming(ALL, TODAY))
    expect(o).toEqual([overdue.id])
    expect(t.sort()).toEqual([todayTimed.id, todayUntimed.id].sort())
    expect(u.sort()).toEqual([tomorrow.id, thisWeek.id, later.id].sort())
    const all = [...o, ...t, ...u]
    expect(new Set(all).size).toBe(all.length)
    expect(all).not.toContain(undated.id)
  })

  it('keeps a due-today task whose time has passed in Today, with an overdue flag', () => {
    const tenAm = 10 * 60
    expect(selectDueToday(ALL, TODAY)).toContainEqual(todayTimed)
    expect(selectOverdue(ALL, TODAY)).not.toContainEqual(todayTimed)
    expect(isPastDueTimeToday(todayTimed, TODAY, tenAm)).toBe(true)
    expect(isOverdue(todayTimed, TODAY, tenAm)).toBe(true)
    // Exactly at the due minute it is not yet overdue.
    expect(isOverdue(todayTimed, TODAY, 9 * 60)).toBe(false)
    expect(isOverdue(todayUntimed, TODAY, 23 * 60 + 59)).toBe(false)
    expect(isOverdue(todayDone, TODAY, tenAm)).toBe(false)
  })

  it('rolls over at midnight', () => {
    const next = '2026-12-25'
    expect(ids(selectDueToday(ALL, next))).toEqual([tomorrow.id])
    expect(ids(selectOverdue(ALL, next)).sort()).toEqual([overdue.id, todayTimed.id, todayUntimed.id].sort())
  })

  it('lists completed tasks due today separately', () => {
    expect(ids(selectDoneToday(ALL, TODAY))).toEqual([todayDone.id])
  })

  it('groups upcoming tasks', () => {
    const groups = groupUpcoming(selectUpcoming(ALL, TODAY), TODAY)
    expect(groups.map((g) => [g.id, ids(g.tasks)])).toEqual([
      ['tomorrow', [tomorrow.id]],
      ['week', [thisWeek.id]],
      ['later', [later.id]],
    ])
  })
})

describe('progress and counts', () => {
  it('derives today’s progress from tasks due today only', () => {
    expect(selectTodayProgress(ALL, TODAY)).toEqual({ done: 1, total: 3 })
    expect(selectTodayProgress([], TODAY)).toEqual({ done: 0, total: 0 })
  })

  it('updates immediately when a task is completed or reopened', () => {
    const ctx = { now: '2026-12-24T12:00:00.000Z', newId: () => 'new-task-0001' }
    const done = applyTaskAction(ALL, { type: 'setCompleted', id: todayTimed.id, completed: true }, ctx)
    expect(selectTodayProgress(done, TODAY)).toEqual({ done: 2, total: 3 })
    const reopened = applyTaskAction(done, { type: 'setCompleted', id: todayDone.id, completed: false }, ctx)
    expect(selectTodayProgress(reopened, TODAY)).toEqual({ done: 1, total: 3 })
  })

  it('counts views from real data', () => {
    expect(selectViewCounts(ALL, TODAY)).toEqual({ today: 3, upcoming: 3, all: 7, completed: 2 })
  })
})

describe('search, filter and sort', () => {
  it('searches title, notes and category case-insensitively', () => {
    expect(ids(filterTasks(ALL, { query: 'DENTIST', priority: 'all', category: 'all' }))).toEqual([todayTimed.id])
    expect(ids(filterTasks(ALL, { query: 'elm st', priority: 'all', category: 'all' }))).toEqual([thisWeek.id])
    expect(ids(filterTasks(ALL, { query: 'admin', priority: 'all', category: 'all' }))).toEqual([later.id])
  })

  it('filters by priority, category and status', () => {
    expect(ids(filterTasks(ALL, { query: '', priority: 'high', category: 'all' }))).toEqual([overdue.id])
    expect(ids(filterTasks(ALL, { query: '', priority: 'all', category: 'home' }))).toEqual([todayUntimed.id])
    expect(filterTasks(ALL, { query: '', priority: 'all', category: 'all', status: 'completed' })).toHaveLength(2)
    expect(filterTasks(ALL, { query: '', priority: 'all', category: 'all', status: 'open' })).toHaveLength(7)
  })

  // Regression: the status filter belongs to All tasks only. With the default
  // "Open" status, Completed showed "No tasks match these filters".
  it('applies the shared status filter only in All tasks', () => {
    const base: TaskFilters = { query: '', priority: 'all', category: 'all', status: 'open', sort: 'due' }
    const asCompleted: TaskFilters = { ...base, status: 'completed' }

    const completed = selectCompleted(ALL)
    expect(ids(filterForView(completed, base, 'completed'))).toEqual(ids(completed))
    expect(ids(selectDoneToday(filterForView(ALL, base, 'today'), TODAY))).toEqual([todayDone.id])

    const upcoming = selectUpcoming(ALL, TODAY)
    expect(ids(filterForView(upcoming, asCompleted, 'upcoming'))).toEqual(ids(upcoming))
    const today = filterForView(ALL, asCompleted, 'today')
    expect(ids(selectOverdue(today, TODAY))).toEqual([overdue.id])
    expect(selectDueToday(today, TODAY)).toHaveLength(2)

    // All tasks still honours it, and the other filters still apply everywhere.
    expect(filterForView(ALL, base, 'all')).toHaveLength(7)
    expect(filterForView(ALL, asCompleted, 'all')).toHaveLength(2)
    expect(ids(filterForView(completed, { ...base, query: 'gym' }, 'completed'))).toEqual([todayDone.id])
  })

  it('sorts by due date with timed tasks first and undated last', () => {
    const sorted = ids(sortTasks([undated, todayUntimed, later, todayTimed, overdue], 'due'))
    expect(sorted).toEqual([overdue.id, todayTimed.id, todayUntimed.id, later.id, undated.id])
  })

  it('sorts by priority, recency and title', () => {
    expect(sortTasks(ALL, 'priority')[0]?.id).toBe(overdue.id)
    const a = makeTask({ title: 'apple', createdAt: '2026-12-02T00:00:00.000Z' })
    const b = makeTask({ title: 'Banana', createdAt: '2026-12-03T00:00:00.000Z' })
    expect(ids(sortTasks([a, b], 'created'))).toEqual([b.id, a.id])
    expect(ids(sortTasks([b, a], 'alpha'))).toEqual([a.id, b.id])
  })

  it('orders completed tasks by completion time and lists categories once', () => {
    expect(ids(selectCompleted(ALL))).toEqual([todayDone.id, oldDone.id])
    expect(listCategories([...ALL, makeTask({ category: 'home' })])).toEqual(['Admin', 'Home'])
  })
})

describe('task actions', () => {
  const ctx = { now: '2026-12-24T12:00:00.000Z', newId: () => 'new-task-0001' }

  it('creates, edits and deletes tasks', () => {
    const input = { title: 'New', description: '', priority: 'low' as const, category: '', dueDate: null, dueTime: null }
    const added = applyTaskAction([], { type: 'add', input }, ctx)
    expect(added).toHaveLength(1)
    expect(added[0]).toMatchObject({ id: 'new-task-0001', completed: false, createdAt: ctx.now })
    const edited = applyTaskAction(added, { type: 'update', id: 'new-task-0001', input: { ...input, title: 'Edited' } }, ctx)
    expect(edited[0]?.title).toBe('Edited')
    expect(applyTaskAction(edited, { type: 'remove', id: 'new-task-0001' }, ctx)).toHaveLength(0)
  })

  it('returns the same array when nothing changes', () => {
    expect(applyTaskAction(ALL, { type: 'remove', id: 'missing-id-000' }, ctx)).toBe(ALL)
    expect(applyTaskAction(ALL, { type: 'setCompleted', id: todayDone.id, completed: true }, ctx)).toBe(ALL)
  })
})
