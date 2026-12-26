import type { ReactNode } from 'react'
import SelectDayCard from './SelectDayCard'
import LogWorkoutCard from './LogWorkoutCard'
import WorkoutDetailsCard from './WorkoutDetailsCard'

type LogModeViewProps = {
  weekDates: Date[]
  today: Date
  selectedDate: string
  workoutDateSet: Set<string>
  dietDateSet: Set<string>
  deficitDateSet: Set<string>
  dietCard: ReactNode
  formatWeekday: (date: Date) => string
  formatLocalIsoDate: (date: Date) => string
  onSelectDate: (iso: string) => void
  showAllMuscleHighlights: boolean
  parseIsoDate: (iso: string) => Date
  formatShortDate: (date: Date) => string
  onToggleHighlights: () => void
  muscleMap: ReactNode
  muscleCategories: Record<string, readonly string[]>
  dayMuscles: string[]
  weeklyMuscleCounts: Map<string, number>
  weeklyWorkedGroups: Set<string>
  onToggleDayMuscle: (group: string) => void
}

export default function LogModeView({
  weekDates,
  today,
  selectedDate,
  workoutDateSet,
  dietDateSet,
  deficitDateSet,
  dietCard,
  formatWeekday,
  formatLocalIsoDate,
  onSelectDate,
  showAllMuscleHighlights,
  parseIsoDate,
  formatShortDate,
  onToggleHighlights,
  muscleMap,
  muscleCategories,
  dayMuscles,
  weeklyMuscleCounts,
  weeklyWorkedGroups,
  onToggleDayMuscle,
}: LogModeViewProps) {
  return (
    <>
      <SelectDayCard
        weekDates={weekDates}
        today={today}
        selectedDate={selectedDate}
        workoutDateSet={workoutDateSet}
        dietDateSet={dietDateSet}
        deficitDateSet={deficitDateSet}
        formatWeekday={formatWeekday}
        formatLocalIsoDate={formatLocalIsoDate}
        onSelectDate={onSelectDate}
      />

      {dietCard}

      <LogWorkoutCard
        showAllMuscleHighlights={showAllMuscleHighlights}
        selectedDate={selectedDate}
        dayMuscles={dayMuscles}
        parseIsoDate={parseIsoDate}
        formatShortDate={formatShortDate}
        onToggleHighlights={onToggleHighlights}
      >
        {muscleMap}
      </LogWorkoutCard>

      <WorkoutDetailsCard
        muscleCategories={muscleCategories}
        showAllMuscleHighlights={showAllMuscleHighlights}
        selectedDate={selectedDate}
        dayMuscles={dayMuscles}
        weeklyMuscleCounts={weeklyMuscleCounts}
        weeklyWorkedGroups={weeklyWorkedGroups}
        parseIsoDate={parseIsoDate}
        formatShortDate={formatShortDate}
        onToggleHighlights={onToggleHighlights}
        onToggleDayMuscle={onToggleDayMuscle}
      />
    </>
  )
}
