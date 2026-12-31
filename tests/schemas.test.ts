import { describe, expect, it } from 'vitest'
import { LIMITS, StoredTaskSchema, validateTaskForm, type TaskFormValues } from '../src/lib/schemas.ts'
import { makeTask } from './helpers.ts'

const base: TaskFormValues = {
  title: 'Pay rent',
  description: '',
  priority: 'medium',
  category: '',
  dueDate: '',
  dueTime: '',
}

describe('task form validation', () => {
  it('accepts a minimal task and maps empty fields to null', () => {
    const r = validateTaskForm(base)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.value).toEqual({ ...base, priority: 'medium', dueDate: null, dueTime: null })
  })

  it('rejects empty and whitespace-only titles', () => {
    for (const title of ['', '   ', '\t\n']) {
      const r = validateTaskForm({ ...base, title })
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.errors.title).toBeDefined()
    }
  })

  it('enforces length limits', () => {
    expect(validateTaskForm({ ...base, title: 'a'.repeat(LIMITS.title) }).ok).toBe(true)
    expect(validateTaskForm({ ...base, title: 'a'.repeat(LIMITS.title + 1) }).ok).toBe(false)
    expect(validateTaskForm({ ...base, description: 'a'.repeat(LIMITS.description + 1) }).ok).toBe(false)
    expect(validateTaskForm({ ...base, category: 'a'.repeat(LIMITS.category + 1) }).ok).toBe(false)
    // Oversized input is rejected before any processing.
    expect(validateTaskForm({ ...base, title: 'a'.repeat(100_000) }).ok).toBe(false)
  })

  it('strips control and bidi-override characters, keeping newlines in notes', () => {
    const r = validateTaskForm({
      ...base,
      title: 'Buy\u0000 milk\u202E',
      description: 'line 1\r\nline\u0007 2',
    })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value.title).toBe('Buy milk')
      expect(r.value.description).toBe('line 1\nline 2')
    }
  })

  it('keeps markup as literal text (rendering escapes it)', () => {
    const r = validateTaskForm({ ...base, title: '<img src=x onerror=alert(1)>' })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.value.title).toBe('<img src=x onerror=alert(1)>')
  })

  it('rejects invalid dates, times and priorities', () => {
    const badDate = validateTaskForm({ ...base, dueDate: '2026-02-30' })
    expect(!badDate.ok && badDate.errors.dueDate).toBeTruthy()
    const badTime = validateTaskForm({ ...base, dueDate: '2026-12-24', dueTime: '25:00' })
    expect(!badTime.ok && badTime.errors.dueTime).toBeTruthy()
    const timeNoDate = validateTaskForm({ ...base, dueTime: '09:00' })
    expect(!timeNoDate.ok && timeNoDate.errors.dueTime).toBe('Add a date before setting a time.')
    const badPriority = validateTaskForm({ ...base, priority: 'urgent' })
    expect(!badPriority.ok && badPriority.errors.priority).toBeTruthy()
  })
})

describe('stored task validation', () => {
  it('accepts a well-formed record', () => {
    expect(StoredTaskSchema.safeParse(makeTask({ dueDate: '2026-12-24', dueTime: '09:00' })).success).toBe(true)
  })

  it('rejects records instead of silently rewriting them', () => {
    expect(StoredTaskSchema.safeParse(makeTask({ title: 'Bad\u0000title' })).success).toBe(false)
    expect(StoredTaskSchema.safeParse(makeTask({ title: '  padded  ' })).success).toBe(false)
    expect(StoredTaskSchema.safeParse(makeTask({ dueDate: null, dueTime: '09:00' })).success).toBe(false)
    expect(StoredTaskSchema.safeParse(makeTask({ completed: true, completedAt: null })).success).toBe(false)
    expect(StoredTaskSchema.safeParse({ ...makeTask(), extra: 1 }).success).toBe(false)
    expect(StoredTaskSchema.safeParse({ ...makeTask(), id: '<script>' }).success).toBe(false)
  })
})
