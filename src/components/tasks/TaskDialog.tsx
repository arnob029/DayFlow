import { useId, useRef, useState, type FormEvent } from 'react'
import { addDays } from '../../lib/dates.ts'
import {
  LIMITS,
  validateTaskForm,
  type TaskFormField,
  type TaskFormValues,
} from '../../lib/schemas.ts'
import { PRIORITIES, type Priority, type Task, type TaskInput } from '../../types/task.ts'
import { Button } from '../ui/Button.tsx'
import { Dialog } from '../ui/Dialog.tsx'

export type TaskDialogState =
  | { mode: 'closed' }
  | { mode: 'create'; defaultDueDate: string | null }
  | { mode: 'edit'; task: Task }

interface TaskDialogProps {
  state: TaskDialogState
  todayKey: string
  categories: string[]
  onClose: () => void
  onSubmit: (input: TaskInput, state: TaskDialogState) => void
}

export function TaskDialog({ state, todayKey, categories, onClose, onSubmit }: TaskDialogProps) {
  const open = state.mode !== 'closed'
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={state.mode === 'edit' ? 'Edit task' : 'New task'}
      sheet
    >
      {open && (
        <TaskForm
          key={state.mode === 'edit' ? state.task.id : 'new'}
          state={state}
          todayKey={todayKey}
          categories={categories}
          onCancel={onClose}
          onSubmit={(input) => onSubmit(input, state)}
        />
      )}
    </Dialog>
  )
}

const PRIORITY_LABEL: Record<Priority, string> = { low: 'Low', medium: 'Medium', high: 'High' }

function initialValues(state: TaskDialogState): TaskFormValues {
  if (state.mode === 'edit') {
    const t = state.task
    return {
      title: t.title,
      description: t.description,
      priority: t.priority,
      category: t.category,
      dueDate: t.dueDate ?? '',
      dueTime: t.dueTime ?? '',
    }
  }
  return {
    title: '',
    description: '',
    priority: 'medium',
    category: '',
    dueDate: state.mode === 'create' && state.defaultDueDate ? state.defaultDueDate : '',
    dueTime: '',
  }
}

const FIELD_ORDER: TaskFormField[] = ['title', 'description', 'priority', 'category', 'dueDate', 'dueTime']

function TaskForm({
  state,
  todayKey,
  categories,
  onCancel,
  onSubmit,
}: {
  state: TaskDialogState
  todayKey: string
  categories: string[]
  onCancel: () => void
  onSubmit: (input: TaskInput) => void
}) {
  const [values, setValues] = useState<TaskFormValues>(() => initialValues(state))
  const [errors, setErrors] = useState<Partial<Record<TaskFormField, string>>>({})
  const formRef = useRef<HTMLFormElement>(null)
  const uid = useId()
  const id = (field: string) => `${uid}-${field}`

  const set = (field: TaskFormField, value: string) => {
    setValues((v) => ({ ...v, [field]: value }))
    if (errors[field]) {
      setErrors((e) => {
        const next = { ...e }
        delete next[field]
        return next
      })
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const result = validateTaskForm(values)
    if (!result.ok) {
      setErrors(result.errors)
      const first = FIELD_ORDER.find((f) => result.errors[f])
      if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
      return
    }
    onSubmit(result.value)
  }

  const errorProps = (field: TaskFormField) =>
    errors[field]
      ? { 'aria-invalid': true as const, 'aria-describedby': id(`${field}-error`) }
      : {}

  const errorText = (field: TaskFormField) =>
    errors[field] ? (
      <p id={id(`${field}-error`)} className="mt-1 text-[12.5px] text-danger">
        {errors[field]}
      </p>
    ) : null

  const tomorrow = addDays(todayKey, 1)
  const label = 'mb-1 block text-[13px] font-medium text-ink'

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <div>
          <label htmlFor={id('title')} className={label}>
            Title
          </label>
          <input
            id={id('title')}
            name="title"
            data-autofocus
            autoComplete="off"
            maxLength={LIMITS.title}
            value={values.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="What needs doing?"
            className="df-field text-[15px]"
            {...errorProps('title')}
          />
          {errorText('title')}
        </div>

        <div>
          <label htmlFor={id('description')} className={label}>
            Notes <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id={id('description')}
            name="description"
            rows={3}
            maxLength={LIMITS.description}
            value={values.description}
            onChange={(e) => set('description', e.target.value)}
            className="df-field resize-y"
            {...errorProps('description')}
          />
          {errorText('description')}
        </div>

        <fieldset>
          <legend className={label}>Priority</legend>
          <div className="inline-flex rounded-md border border-rule-strong p-0.5">
            {PRIORITIES.map((p) => (
              <label
                key={p}
                className={`df-touch inline-flex cursor-pointer items-center justify-center rounded-[5px] px-3 py-1.5 text-[13px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${values.priority === p ? 'bg-accent text-accent-ink' : 'text-ink hover:bg-sunk'}`}
              >
                <input
                  type="radio"
                  name="priority"
                  value={p}
                  checked={values.priority === p}
                  onChange={() => set('priority', p)}
                  className="sr-only"
                />
                {PRIORITY_LABEL[p]}
              </label>
            ))}
          </div>
          {errorText('priority')}
        </fieldset>

        <div>
          <label htmlFor={id('category')} className={label}>
            Category <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id={id('category')}
            name="category"
            list={id('categories')}
            autoComplete="off"
            maxLength={LIMITS.category}
            value={values.category}
            onChange={(e) => set('category', e.target.value)}
            placeholder="e.g. Home, Work"
            className="df-field"
            {...errorProps('category')}
          />
          <datalist id={id('categories')}>
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          {errorText('category')}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_140px]">
          <div>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <label htmlFor={id('dueDate')} className="text-[13px] font-medium text-ink">
                Due date <span className="font-normal text-muted">(optional)</span>
              </label>
              <span className="flex gap-1">
                <QuickDate label="Today" onClick={() => set('dueDate', todayKey)} />
                <QuickDate label="Tomorrow" onClick={() => set('dueDate', tomorrow)} />
                {values.dueDate !== '' && (
                  <QuickDate
                    label="Clear"
                    onClick={() => {
                      set('dueDate', '')
                      set('dueTime', '')
                    }}
                  />
                )}
              </span>
            </div>
            <input
              id={id('dueDate')}
              name="dueDate"
              type="date"
              min="2000-01-01"
              max="2100-12-31"
              value={values.dueDate}
              onChange={(e) => set('dueDate', e.target.value)}
              className="df-field"
              {...errorProps('dueDate')}
            />
            {errorText('dueDate')}
          </div>
          <div>
            <label htmlFor={id('dueTime')} className={`${label} sm:mt-0`}>
              Time <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id={id('dueTime')}
              name="dueTime"
              type="time"
              value={values.dueTime}
              onChange={(e) => set('dueTime', e.target.value)}
              className="df-field"
              {...errorProps('dueTime')}
            />
            {errorText('dueTime')}
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-rule px-5 py-3.5">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary">
          {state.mode === 'edit' ? 'Save changes' : 'Add task'}
        </Button>
      </div>
    </form>
  )
}

function QuickDate({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="df-touch inline-flex items-center justify-center rounded px-1.5 py-0.5 text-[12px] text-accent hover:bg-accent-soft"
    >
      {label}
    </button>
  )
}
