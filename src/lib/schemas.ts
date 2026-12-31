import { z } from 'zod'
import { PRIORITIES, type Task, type TaskInput } from '../types/task.ts'
import { isValidDateKey, isValidTime } from './dates.ts'

// Zod's optional fast path probes `new Function`, which a strict CSP (no
// 'unsafe-eval') reports as a violation even when the probe is caught.
z.config({ jitless: true })

export const LIMITS = {
  title: 200,
  description: 2000,
  category: 40,
  maxTasks: 5000,
  /** Upper bound for the raw stored string (characters). */
  maxStoredChars: 2_000_000,
} as const

// Control characters (except newline in multi-line text) and bidirectional
// override characters, which can make text display differently from what it is.
const CONTROL_ALL = /[\u0000-\u001F\u007F-\u009F]/g
const CONTROL_EXCEPT_NEWLINE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g
const BIDI_OVERRIDES = /[\u202A-\u202E\u2066-\u2069]/g

export function cleanSingleLine(value: string): string {
  return value.replace(CONTROL_ALL, ' ').replace(BIDI_OVERRIDES, '').replace(/\s+/g, ' ').trim()
}

export function cleanMultiLine(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL_EXCEPT_NEWLINE, '')
    .replace(BIDI_OVERRIDES, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const titleField = z
  .string()
  .max(LIMITS.title * 4)
  .transform(cleanSingleLine)
  .pipe(
    z
      .string()
      .min(1, 'Add a title for this task.')
      .max(LIMITS.title, `Keep the title to ${LIMITS.title} characters or fewer.`),
  )

const descriptionField = z
  .string()
  .max(LIMITS.description * 4)
  .transform(cleanMultiLine)
  .pipe(
    z
      .string()
      .max(LIMITS.description, `Keep the notes to ${LIMITS.description} characters or fewer.`),
  )

const categoryField = z
  .string()
  .max(LIMITS.category * 4)
  .transform(cleanSingleLine)
  .pipe(
    z.string().max(LIMITS.category, `Keep the category to ${LIMITS.category} characters or fewer.`),
  )

const priorityField = z.enum(PRIORITIES, 'Choose low, medium or high.')

/** Raw values from the task form (empty strings mean "not set"). */
export interface TaskFormValues {
  title: string
  description: string
  priority: string
  category: string
  dueDate: string
  dueTime: string
}

export const TaskFormSchema = z
  .strictObject({
    title: titleField,
    description: descriptionField,
    priority: priorityField,
    category: categoryField,
    dueDate: z
      .string()
      .refine((v) => v === '' || isValidDateKey(v), 'Enter a real date between 2000 and 2100.'),
    dueTime: z.string().refine((v) => v === '' || isValidTime(v), 'Enter a time such as 09:30.'),
  })
  .refine((v) => v.dueTime === '' || v.dueDate !== '', {
    message: 'Add a date before setting a time.',
    path: ['dueTime'],
  })
  .transform(
    (v): TaskInput => ({
      title: v.title,
      description: v.description,
      priority: v.priority,
      category: v.category,
      dueDate: v.dueDate === '' ? null : v.dueDate,
      dueTime: v.dueTime === '' ? null : v.dueTime,
    }),
  )

export type TaskFormField = keyof TaskFormValues

export function validateTaskForm(
  values: TaskFormValues,
): { ok: true; value: TaskInput } | { ok: false; errors: Partial<Record<TaskFormField, string>> } {
  const result = TaskFormSchema.safeParse(values)
  if (result.success) return { ok: true, value: result.data }
  const errors: Partial<Record<TaskFormField, string>> = {}
  for (const issue of result.error.issues) {
    const field = issue.path[0]
    if (typeof field === 'string' && field in values && !(field in errors)) {
      errors[field as TaskFormField] = issue.message
    }
  }
  return { ok: false, errors }
}

const timestamp = z
  .string()
  .max(40)
  .refine((v) => /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v)), 'invalid timestamp')

// Stored fields are checked, never silently rewritten: a value that would change
// when cleaned counts as invalid, so recovery stays an explicit user decision.
const storedTitle = z
  .string()
  .min(1)
  .max(LIMITS.title)
  .refine((v) => v === cleanSingleLine(v), 'invalid title')
const storedDescription = z
  .string()
  .max(LIMITS.description)
  .refine((v) => v === cleanMultiLine(v), 'invalid notes')
const storedCategory = z
  .string()
  .max(LIMITS.category)
  .refine((v) => v === cleanSingleLine(v), 'invalid category')

/** A stored task record. Stored data is never trusted, even if this app wrote it. */
export const StoredTaskSchema = z
  .strictObject({
    id: z.string().regex(/^[A-Za-z0-9-]{8,64}$/, 'invalid id'),
    title: storedTitle,
    description: storedDescription,
    priority: priorityField,
    category: storedCategory,
    dueDate: z.string().refine(isValidDateKey, 'invalid due date').nullable(),
    dueTime: z.string().refine(isValidTime, 'invalid due time').nullable(),
    completed: z.boolean(),
    completedAt: timestamp.nullable(),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .refine((t) => t.dueTime === null || t.dueDate !== null, {
    message: 'time without a date',
    path: ['dueTime'],
  })
  .refine((t) => t.completed === (t.completedAt !== null), {
    message: 'completion state mismatch',
    path: ['completedAt'],
  })

/** The stored envelope; records are validated one by one afterwards. */
export const StoredEnvelopeSchema = z.strictObject({
  version: z.literal(1),
  revision: z.number().int().nonnegative(),
  tasks: z.array(z.unknown()).max(LIMITS.maxTasks),
})

// Compile-time check that the schema output matches the Task type.
type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const _storedTaskMatches: Equals<z.output<typeof StoredTaskSchema>, Task> = true
void _storedTaskMatches
