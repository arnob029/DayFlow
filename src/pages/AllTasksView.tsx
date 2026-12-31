import { filterTasks, sortTasks } from '../lib/selectors.ts'
import { TaskList } from '../components/tasks/TaskList.tsx'
import { TaskToolbar } from '../components/tasks/TaskToolbar.tsx'
import { EmptyState } from '../components/ui/EmptyState.tsx'
import { AddTaskButton, NoMatches, ViewHeader, listContext, type ViewProps } from './shared.tsx'

export function AllTasksView(props: ViewProps) {
  const { tasks, filters, onFiltersChange, categories, onAdd, canEdit } = props
  const ctx = listContext(props)
  const visible = sortTasks(filterTasks(tasks, filters), filters.sort)
  const open = tasks.filter((t) => !t.completed).length

  return (
    <>
      <ViewHeader
        title="All tasks"
        subtitle={`${open} open, ${tasks.length - open} completed. Tasks without a date live here.`}
      />
      {tasks.length === 0 ? (
        <EmptyState
          title="No tasks yet."
          action={<AddTaskButton onAdd={onAdd} canEdit={canEdit} />}
        >
          Everything you add appears here, with or without a due date.
        </EmptyState>
      ) : (
        <>
          <TaskToolbar
            filters={filters}
            onChange={onFiltersChange}
            categories={categories}
            showStatus
          />
          {visible.length === 0 ? (
            <NoMatches filters={filters} onFiltersChange={onFiltersChange} />
          ) : (
            <TaskList tasks={visible} gutter="date" label="All tasks" {...ctx} />
          )}
        </>
      )}
    </>
  )
}
