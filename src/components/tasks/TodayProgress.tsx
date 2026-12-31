interface TodayProgressProps {
  done: number
  total: number
  overdue: number
}

/** The hairline rule under the date fills as today's tasks are completed. */
export function TodayProgress({ done, total, overdue }: TodayProgressProps) {
  const summary =
    total === 0
      ? 'Nothing due today'
      : done === total
        ? `All ${total} done`
        : `${done} of ${total} done`
  return (
    <div className="mt-4">
      <progress
        className="progress-rule"
        max={Math.max(total, 1)}
        value={done}
        aria-label="Today’s progress"
        aria-valuetext={summary}
      />
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[13px] tabular-nums">
        <span className="text-ink">{summary}</span>
        {overdue > 0 && (
          <span className="font-medium text-danger">
            {overdue} overdue from earlier
          </span>
        )}
      </div>
    </div>
  )
}
