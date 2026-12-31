import { ChevronRight } from 'lucide-react'
import { formatMonthYear, formatWeekday } from '../lib/dates.ts'
import {
  filterForView,
  selectDoneToday,
  selectDueToday,
  selectOverdue,
  selectTodayProgress,
  selectUpcoming,
  sortTasks,
} from '../lib/selectors.ts'
import { TaskList, TaskSection } from '../components/tasks/TaskList.tsx'
import { TaskToolbar } from '../components/tasks/TaskToolbar.tsx'
import { TodayProgress } from '../components/tasks/TodayProgress.tsx'
import { EmptyState } from '../components/ui/EmptyState.tsx'
import { AddTaskButton, NoMatches, listContext, type ViewProps } from './shared.tsx'

export function TodayView(props: ViewProps) {
  const { tasks, now, todayKey, filters, onFiltersChange, categories, onAdd, canEdit } = props
  const ctx = listContext(props)

  // Progress and counts always reflect all saved tasks, not the current filters.
  const progress = selectTodayProgress(tasks, todayKey)
  const allOverdue = selectOverdue(tasks, todayKey)
  const allDueToday = selectDueToday(tasks, todayKey)

  const visible = sortTasks(filterForView(tasks, filters, 'today'), filters.sort)
  const overdue = selectOverdue(visible, todayKey)
  const dueToday = selectDueToday(visible, todayKey)
  const doneToday = selectDoneToday(visible, todayKey)

  const nothingForToday = allOverdue.length === 0 && allDueToday.length === 0
  const filteredOut = !nothingForToday && overdue.length === 0 && dueToday.length === 0

  return (
    <>
      <header className="mb-8 sm:pl-[84px]">
        <p className="text-[13.5px] text-muted">{formatWeekday(now)}</p>
        <h1
          id="view-heading"
          tabIndex={-1}
          className="mt-0.5 flex flex-wrap items-baseline gap-x-3 font-serif text-ink outline-none"
        >
          <span className="text-[60px] leading-[0.9] tracking-tight tabular-nums sm:text-[72px]">
            {now.getDate()}
          </span>{' '}
          <span className="text-[22px] leading-tight sm:text-[26px]">{formatMonthYear(now)}</span>
        </h1>
        <TodayProgress done={progress.done} total={progress.total} overdue={allOverdue.length} />
      </header>

      {tasks.length === 0 ? (
        <EmptyState
          title="Your list is empty."
          action={<AddTaskButton onAdd={onAdd} canEdit={canEdit}>Add your first task</AddTaskButton>}
        >
          Add something you want to get done today. Give it a time if it has one, and DayFlow keeps
          it in order here.
        </EmptyState>
      ) : (
        <>
          <TaskToolbar
            filters={filters}
            onChange={onFiltersChange}
            categories={categories}
            showStatus={false}
          />

          {nothingForToday && (
            <EmptyState
              title={progress.total > 0 ? 'Everything due today is done.' : 'Nothing due today.'}
              action={<AddTaskButton onAdd={onAdd} canEdit={canEdit}>Add a task for today</AddTaskButton>}
            >
              {doneToday.length > 0 && 'Reopen anything from “Done today” below. '}
              {selectUpcoming(tasks, todayKey).length > 0
                ? 'Later tasks are waiting in Upcoming. Tasks without a date are in All tasks.'
                : 'Tasks without a date are in All tasks.'}
            </EmptyState>
          )}

          {filteredOut && <NoMatches filters={filters} onFiltersChange={onFiltersChange} />}

          {overdue.length > 0 && (
            <TaskSection title="Overdue" count={overdue.length} tone="danger">
              <TaskList tasks={overdue} gutter="date" label="Overdue tasks" {...ctx} />
            </TaskSection>
          )}

          {dueToday.length > 0 && (
            <TaskSection title="Due today" count={dueToday.length}>
              <TaskList tasks={dueToday} gutter="time" label="Tasks due today" {...ctx} />
            </TaskSection>
          )}

          {doneToday.length > 0 && (
            <details className="group mt-8">
              <summary className="df-touch flex w-fit cursor-pointer list-none items-center gap-1.5 rounded text-[13px] text-muted select-none hover:text-ink sm:ml-[84px] [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  size={15}
                  aria-hidden="true"
                  className="transition-transform group-open:rotate-90"
                />
                Done today ({doneToday.length})
              </summary>
              <div className="mt-2">
                <TaskList tasks={doneToday} gutter="time" label="Done today" {...ctx} />
              </div>
            </details>
          )}
        </>
      )}
    </>
  )
}
