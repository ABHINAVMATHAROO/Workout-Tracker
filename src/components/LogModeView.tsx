import type { ReactNode } from 'react'
import SelectDayCard from './SelectDayCard'
import LogWorkoutCard from './LogWorkoutCard'
import WorkoutDetailsCard from './WorkoutDetailsCard'
import ThisWeekCard from './ThisWeekCard'
import MonthlyWorkoutTimeBlurb from './MonthlyWorkoutTimeBlurb'

type LogModeViewProps = {
  weekDates: Date[]
  today: Date
  selectedDate: string
  daysWorked: number
  workoutDateSet: Set<string>
  dietDateSet: Set<string>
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
  daysToGo: number
  daysOverGoal: number
  goalDays: number
  goalBoxCount: number
  onEditGoal: () => void
  currentMonthLabel: string
  monthlyWorkoutTimePercentLabel: string
}

export default function LogModeView({
  weekDates,
  today,
  selectedDate,
  daysWorked,
  workoutDateSet,
  dietDateSet,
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
  daysToGo,
  daysOverGoal,
  goalDays,
  goalBoxCount,
  onEditGoal,
  currentMonthLabel,
  monthlyWorkoutTimePercentLabel,
}: LogModeViewProps) {
  return (
    <>
      <MonthlyWorkoutTimeBlurb
        monthLabel={currentMonthLabel}
        percentLabel={monthlyWorkoutTimePercentLabel}
      />

      <SelectDayCard
        weekDates={weekDates}
        today={today}
        selectedDate={selectedDate}
        daysWorked={daysWorked}
        workoutDateSet={workoutDateSet}
        dietDateSet={dietDateSet}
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

      <ThisWeekCard
        daysWorked={daysWorked}
        daysToGo={daysToGo}
        daysOverGoal={daysOverGoal}
        goalDays={goalDays}
        goalBoxCount={goalBoxCount}
        onEditGoal={onEditGoal}
      />
    </>
  )
}
