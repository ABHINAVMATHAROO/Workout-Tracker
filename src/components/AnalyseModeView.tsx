import type { ReactNode } from 'react'
import ConsistencyChart, { type ConsistencyBar } from './ConsistencyChart'
import { isOnTarget, type DietLog } from '../diet/dietStreak'
import { getNetCalories, isDeficit, isHalfLogged } from '../diet/netCalories'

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
  netTarget: number
  workoutDateSet: Set<string>
  streakCard: ReactNode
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
  netTarget,
  workoutDateSet,
  streakCard,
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

  const buildCalorieChart = (
    getCalories: (iso: string) => number | undefined,
    isGood: (iso: string) => boolean,
    target: number,
    unit: string,
    getNote: (iso: string) => string = () => ''
  ) => {
    const bars = dietDates.map((date): ConsistencyBar => {
      const key = formatLocalIsoDate(date)
      const label = formatShortDate(date)
      const calories = getCalories(key)
      const isOver = calories !== undefined && calories > target
      return {
        key,
        label,
        value: calories ?? 0,
        detail:
          calories === undefined
            ? `${label}: not logged`
            : `${label}: ${calories.toLocaleString('en-US')} ${unit}${isOver ? ', over' : getNote(key)}`,
        color: isGood(key) ? 'orange' : 'gray',
      }
    })
    // Headroom above the tallest value, so the target never sits on the top label.
    const peak = Math.max(target, ...bars.map((bar) => bar.value))
    return { bars, target, max: Math.ceil((peak * 1.2) / 500) * 500 }
  }

  const intakeChart = buildCalorieChart(
    (iso) => dietLog[iso],
    (iso) => isOnTarget(dietLog[iso], dietTarget),
    dietTarget,
    'kcal'
  )
  const netChart = buildCalorieChart(
    (iso) => getNetCalories(dietLog[iso], workoutDateSet.has(iso)),
    (iso) => isDeficit(dietLog[iso], workoutDateSet.has(iso), netTarget),
    netTarget,
    'net',
    (iso) => (isHalfLogged(dietLog[iso]) ? ', half day' : '')
  )

  return (
    <>
      <ConsistencyChart title="Deficit" {...netChart} />
      {streakCard}
      <ConsistencyChart
        title="Consistency"
        bars={workoutBars}
        max={DAYS_PER_WEEK}
        target={goalDays}
      />
      <ConsistencyChart title="Diet" {...intakeChart} />
    </>
  )
}
