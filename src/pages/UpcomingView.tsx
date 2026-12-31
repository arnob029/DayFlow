import { filterForView, groupUpcoming, selectUpcoming, sortTasks } from '../lib/selectors.ts'
import { TaskList, TaskSection } from '../components/tasks/TaskList.tsx'
import { TaskToolbar } from '../components/tasks/TaskToolbar.tsx'
import { EmptyState } from '../components/ui/EmptyState.tsx'
import { AddTaskButton, NoMatches, ViewHeader, listContext, type ViewProps } from './shared.tsx'

export function UpcomingView(props: ViewProps) {
  const { tasks, todayKey, filters, onFiltersChange, categories, onAdd, canEdit } = props
  const ctx = listContext(props)
  const allUpcoming = selectUpcoming(tasks, todayKey)
  const groups = groupUpcoming(
    sortTasks(filterForView(allUpcoming, filters, 'upcoming'), filters.sort),
    todayKey,
  )

  return (
    <>
      <ViewHeader title="Upcoming" subtitle="Open tasks due after today." />
      {allUpcoming.length === 0 ? (
        <EmptyState
          title="Nothing scheduled after today."
          action={<AddTaskButton onAdd={onAdd} canEdit={canEdit}>Plan a task</AddTaskButton>}
        >
          Give a task a future date and it appears here, grouped by when it’s due.
        </EmptyState>
      ) : (
        <>
          <TaskToolbar
            filters={filters}
            onChange={onFiltersChange}
            categories={categories}
            showStatus={false}
          />
          {groups.length === 0 ? (
            <NoMatches filters={filters} onFiltersChange={onFiltersChange} />
          ) : (
            groups.map((g) => (
              <TaskSection key={g.id} title={g.label} count={g.tasks.length}>
                <TaskList tasks={g.tasks} gutter="date" label={g.label} {...ctx} />
              </TaskSection>
            ))
          )}
        </>
      )}
    </>
  )
}
