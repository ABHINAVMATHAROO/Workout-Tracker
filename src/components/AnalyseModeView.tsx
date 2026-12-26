import ConsistencyChart, { type ConsistencyBar } from './ConsistencyChart'
import { isOnTarget, type DietLog } from '../diet/dietStreak'

type HistoryWeek = {
  start: Date
  count: number
  isCurrent: boolean
}

type AnalyseModeViewProps = {
  historyWeeks: HistoryWeek[]
  goalDays: number
  /** Oldest first, ending today. */
  dietDates: Date[]
  dietLog: DietLog
  dietTarget: number
  formatShortDate: (date: Date) => string
  formatLocalIsoDate: (date: Date) => string
}

const DAYS_PER_WEEK = 7

export default function AnalyseModeView({
  historyWeeks,
  goalDays,
  dietDates,
  dietLog,
  dietTarget,
  formatShortDate,
  formatLocalIsoDate,
}: AnalyseModeViewProps) {
  const workoutBars = historyWeeks.map((week): ConsistencyBar => {
    const label = formatShortDate(week.start)
    return {
      key: formatLocalIsoDate(week.start),
      label,
      value: week.count,
      detail: `Week of ${label}: ${week.count} ${week.count === 1 ? 'day' : 'days'}`,
      color: week.isCurrent ? 'green' : 'blue',
    }
  })

  const dietBars = dietDates.map((date): ConsistencyBar => {
    const key = formatLocalIsoDate(date)
    const label = formatShortDate(date)
    const calories = dietLog[key]
    const isOver = calories !== undefined && calories > dietTarget
    return {
      key,
      label,
      value: calories ?? 0,
      detail:
        calories === undefined
          ? `${label}: not logged`
          : `${label}: ${calories.toLocaleString('en-US')} kcal${isOver ? ', over' : ''}`,
      color: isOnTarget(calories, dietTarget) ? 'orange' : 'gray',
    }
  })

  // Headroom above the tallest value, so the target never sits on the top label.
  const dietPeak = Math.max(dietTarget, ...dietBars.map((bar) => bar.value))
  const dietMax = Math.ceil((dietPeak * 1.2) / 500) * 500

  return (
    <>
      <ConsistencyChart
        title="Consistency"
        bars={workoutBars}
        max={DAYS_PER_WEEK}
        target={goalDays}
      />
      <ConsistencyChart
        title="Diet"
        bars={dietBars}
        max={dietMax}
        target={dietTarget}
      />
    </>
  )
}
