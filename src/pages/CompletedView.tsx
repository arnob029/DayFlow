import { filterForView, selectCompleted, sortTasks } from '../lib/selectors.ts'
import { TaskList } from '../components/tasks/TaskList.tsx'
import { TaskToolbar } from '../components/tasks/TaskToolbar.tsx'
import { EmptyState } from '../components/ui/EmptyState.tsx'
import { NoMatches, ViewHeader, listContext, type ViewProps } from './shared.tsx'

export function CompletedView(props: ViewProps) {
  const { tasks, filters, onFiltersChange, categories } = props
  const ctx = listContext(props)
  const completed = selectCompleted(tasks)
  const filtered = filterForView(completed, filters, 'completed')
  // The default sort here is most recently completed first.
  const visible = filters.sort === 'due' ? filtered : sortTasks(filtered, filters.sort)

  return (
    <>
      <ViewHeader title="Completed" subtitle="Finished tasks, most recent first. Reopen any of them." />
      {completed.length === 0 ? (
        <EmptyState title="Nothing completed yet.">
          Tasks you mark as done appear here, where you can reopen them.
        </EmptyState>
      ) : (
        <>
          <TaskToolbar
            filters={filters}
            onChange={onFiltersChange}
            categories={categories}
            showStatus={false}
            dueSortLabel="Recently completed"
          />
          {visible.length === 0 ? (
            <NoMatches filters={filters} onFiltersChange={onFiltersChange} />
          ) : (
            <TaskList tasks={visible} gutter="date" label="Completed tasks" {...ctx} />
          )}
        </>
      )}
    </>
  )
}
