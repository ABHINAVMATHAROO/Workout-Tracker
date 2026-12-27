import { useEffect, useMemo, useRef, useState } from 'react'
import AuthScreen from './AuthScreen'
import AnalyseModeView from './components/AnalyseModeView'
import AppHeader from './components/AppHeader'
import FloatingModeNav, { type AppMode } from './components/FloatingModeNav'
import LogDietCard from './components/LogDietCard'
import LogModeView from './components/LogModeView'
import MuscleMap from './components/MuscleMap'
import StreakCard from './components/StreakCard'
import TargetsCard from './components/TargetsCard'
import {
  addDays,
  formatLocalIsoDate,
  formatShortDate,
  formatWeekday,
  parseIsoDate,
  startOfWeekMonday,
} from './dates'
import { calculateDietStreak } from './diet/dietStreak'
import { isDeficit } from './diet/netCalories'
import { useAccount } from './hooks/useAccount'
import { useBestStreaks } from './hooks/useBestStreaks'
import { useToday } from './hooks/useToday'
import { useUserData } from './hooks/useUserData'
import { useWorkouts } from './hooks/useWorkouts'
import { calculateStreaks } from './streakCalculator'
import { clearCalories, saveCalories, saveDietTarget, saveNetTarget, saveWorkoutTarget } from './userData'

const MUSCLE_CATEGORIES = {
  Push: ['Chest', 'Triceps', 'Shoulder'],
  Pull: ['Back', 'Biceps', 'Forearms'],
  Other: ['Legs', 'Core'],
} as const

export default function App() {
  const today = useToday()
  const todayIso = formatLocalIsoDate(today)
  const { status, user, profile, setProfile, signIn, createProfile, declineProfile } = useAccount()
  const userId = status === 'ready' && user ? user.uid : null
  const { workouts, toggleMuscle, saveError } = useWorkouts(userId)
  const { dietLog, dietTarget, netTarget, workoutTarget: goalDays } = useUserData(userId)

  const [appMode, setAppMode] = useState<AppMode>('log')
  const [showAllMuscleHighlights, setShowAllMuscleHighlights] = useState(false)
  const [muscleView, setMuscleView] = useState<'front' | 'back'>('front')
  const weekStart = useMemo(() => startOfWeekMonday(today), [today])
  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, idx) => addDays(weekStart, idx)),
    [weekStart]
  )

  const workoutsThisWeek = useMemo(() => {
    const startIso = formatLocalIsoDate(weekStart)
    const endIso = formatLocalIsoDate(addDays(weekStart, 6))
    return workouts.filter(
      (workout) => workout.date >= startIso && workout.date <= endIso
    )
  }, [weekStart, workouts])

  const currentMonthLabel = useMemo(
    () => new Intl.DateTimeFormat('en-US', { month: 'long' }).format(today),
    [today]
  )

  const monthlyWorkoutTimePercentLabel = useMemo(() => {
    const year = today.getFullYear()
    const month = today.getMonth()
    const monthStartIso = formatLocalIsoDate(new Date(year, month, 1))
    const monthEndIso = formatLocalIsoDate(new Date(year, month + 1, 0))
    const workoutsThisMonth = workouts.filter(
      (workout) => workout.date >= monthStartIso && workout.date <= monthEndIso
    ).length
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const percent = (workoutsThisMonth / (24 * daysInMonth)) * 100
    return `${percent.toFixed(2)}%`
  }, [today, workouts])

  const workoutDateSet = useMemo(() => {
    const set = new Set<string>()
    workouts.forEach((workout) => set.add(workout.date))
    return set
  }, [workouts])

  const { currentWorkoutStreak, bestWorkoutStreak, bestGoalStreak } =
    useMemo(() => calculateStreaks(workouts, goalDays, today), [workouts, goalDays, today])
  useBestStreaks({ userId, workouts, goalDays, bestWorkoutStreak, bestGoalStreak, profile, setProfile })

  const [selectedDate, setSelectedDate] = useState(todayIso)
  const previousTodayIso = useRef(todayIso)
  // Overnight, move on to the new day unless another day was picked.
  useEffect(() => {
    const previous = previousTodayIso.current
    previousTodayIso.current = todayIso
    setSelectedDate((selected) => (selected === previous ? todayIso : selected))
  }, [todayIso])

  const weeklyMuscleCounts = useMemo(() => {
    const counts = new Map<string, number>()
    workoutsThisWeek.forEach((workout) => {
      workout.muscleGroups.forEach((group) => {
        counts.set(group, (counts.get(group) ?? 0) + 1)
      })
    })
    return counts
  }, [workoutsThisWeek])

  const highlightCounts = useMemo(() => {
    if (!showAllMuscleHighlights) return new Map<string, number>()
    return weeklyMuscleCounts
  }, [showAllMuscleHighlights, weeklyMuscleCounts])

  const dayWorkout = workouts.find((workout) => workout.date === selectedDate)
  const dayMuscles = dayWorkout?.muscleGroups ?? []
  const weeklyWorkedGroups = useMemo(
    () => new Set(Array.from(weeklyMuscleCounts.keys()).filter((group) => (weeklyMuscleCounts.get(group) ?? 0) > 0)),
    [weeklyMuscleCounts]
  )

  const historyWeeks = useMemo(() => {
    const count = 8
    return Array.from({ length: count }, (_, idx) => {
      const start = addDays(weekStart, -7 * (count - 1 - idx))
      const end = addDays(start, 6)
      const startIso = formatLocalIsoDate(start)
      const endIso = formatLocalIsoDate(end)
      const uniqueDates = new Set(
        workouts
          .filter((workout) => workout.date >= startIso && workout.date <= endIso)
          .map((workout) => workout.date)
      )
      return {
        start,
        count: uniqueDates.size,
        isCurrent: start.getTime() === weekStart.getTime(),
      }
    })
  }, [weekStart, workouts])

  const dietDates = useMemo(() => Array.from({ length: 8 }, (_, idx) => addDays(today, idx - 7)), [today])
  const dietDateSet = useMemo(() => new Set(Object.keys(dietLog)), [dietLog])
  const deficitDateSet = useMemo(
    () =>
      new Set(
        Object.keys(dietLog).filter((iso) =>
          isDeficit(dietLog[iso], workoutDateSet.has(iso), netTarget)
        )
      ),
    [dietLog, netTarget, workoutDateSet]
  )
  const dietStreak = useMemo(
    () => calculateDietStreak(dietLog, dietTarget, todayIso),
    [dietLog, dietTarget, todayIso]
  )

  if (!userId) {
    return (
      <AuthScreen
        variant={status === 'ready' ? 'loading' : status}
        onSignIn={signIn}
        onCreateProfile={createProfile}
        onDeclineProfile={declineProfile}
      />
    )
  }

  const toggleDayMuscle = (group: string) => void toggleMuscle(selectedDate, group)

  return (
    <>
    <div className="app">
      <AppHeader
        displayName={user?.displayName ?? null}
        weekStart={weekStart}
        monthLabel={currentMonthLabel}
        percentLabel={monthlyWorkoutTimePercentLabel}
      />

      {appMode === 'log' ? (
        <LogModeView
          weekDates={weekDates}
          today={today}
          selectedDate={selectedDate}
          workoutDateSet={workoutDateSet}
          dietDateSet={dietDateSet}
          deficitDateSet={deficitDateSet}
          dietCard={
            <LogDietCard
              selectedDate={selectedDate}
              todayIso={todayIso}
              formatDateLabel={(iso) => formatShortDate(parseIsoDate(iso))}
              log={dietLog}
              onSaveCalories={(iso, calories) => saveCalories(userId, iso, calories)}
              onClearCalories={(iso) => clearCalories(userId, iso)}
            />
          }
          formatWeekday={formatWeekday}
          formatLocalIsoDate={formatLocalIsoDate}
          onSelectDate={setSelectedDate}
          showAllMuscleHighlights={showAllMuscleHighlights}
          parseIsoDate={parseIsoDate}
          formatShortDate={formatShortDate}
          onToggleHighlights={() => setShowAllMuscleHighlights((prev) => !prev)}
          muscleMap={
            <MuscleMap
              weeklyCounts={highlightCounts}
              selectedGroups={showAllMuscleHighlights ? [] : dayMuscles}
              view={muscleView}
              onToggle={toggleDayMuscle}
              onFlip={() =>
                setMuscleView((prev) => (prev === 'front' ? 'back' : 'front'))
              }
            />
          }
          muscleCategories={MUSCLE_CATEGORIES}
          dayMuscles={dayMuscles}
          weeklyMuscleCounts={weeklyMuscleCounts}
          weeklyWorkedGroups={weeklyWorkedGroups}
          onToggleDayMuscle={toggleDayMuscle}
        />
      ) : (
        <>
          <AnalyseModeView
            historyWeeks={historyWeeks}
            goalDays={goalDays}
            dietDates={dietDates}
            dietLog={dietLog}
            dietTarget={dietTarget}
            netTarget={netTarget}
            workoutDateSet={workoutDateSet}
            streakCard={
              <StreakCard
                currentWorkoutStreak={currentWorkoutStreak}
                bestWorkoutStreak={bestWorkoutStreak}
                currentDietStreak={dietStreak.current}
                bestDietStreak={dietStreak.best}
              />
            }
            formatShortDate={formatShortDate}
            formatLocalIsoDate={formatLocalIsoDate}
          />
          <TargetsCard
            workoutTarget={goalDays}
            dietTarget={dietTarget}
            netTarget={netTarget}
            onSaveWorkoutTarget={(days) => saveWorkoutTarget(userId, days)}
            onSaveDietTarget={(calories) => saveDietTarget(userId, calories)}
            onSaveNetTarget={(calories) => saveNetTarget(userId, calories)}
          />
        </>
      )}
    </div>
    <FloatingModeNav mode={appMode} onChangeMode={setAppMode} />
    <p role="alert" className={saveError ? 'toast' : ''}>
      {saveError}
    </p>
    </>
  )
}
