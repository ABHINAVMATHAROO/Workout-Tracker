import { addDays, formatLocalIsoDate, parseIsoDate, startOfWeekMonday } from './dates.ts'

type WorkoutEntry = {
  date: string
}

type WeekSummary = {
  daysWorked: number
  hasWorkout: boolean
  meetsGoal: boolean
  isCurrentWeek: boolean
}

const computeCurrentStreak = (
  weeks: WeekSummary[],
  predicate: (week: WeekSummary) => boolean
) => {
  let count = 0
  for (let index = weeks.length - 1; index >= 0; index -= 1) {
    const week = weeks[index]
    if (!predicate(week)) {
      // Do not break streak on an in-progress week that can still be completed.
      if (week.isCurrentWeek) {
        continue
      }
      break
    }
    count += 1
  }
  return count
}

const computeBestStreak = (
  weeks: WeekSummary[],
  predicate: (week: WeekSummary) => boolean
) => {
  let best = 0
  let current = 0
  weeks.forEach((week) => {
    if (predicate(week)) {
      current += 1
      best = Math.max(best, current)
    } else {
      current = 0
    }
  })
  return best
}

export const calculateStreaks = (
  workouts: WorkoutEntry[],
  goalDays: number,
  today: Date
) => {
  if (workouts.length === 0) {
    return {
      currentWorkoutStreak: 0,
      currentGoalStreak: 0,
      bestWorkoutStreak: 0,
      bestGoalStreak: 0,
    }
  }

  const weekMap = new Map<string, Set<string>>()
  const workoutDates = workouts.map((workout) => parseIsoDate(workout.date))
  workoutDates.forEach((date, index) => {
    const weekStart = startOfWeekMonday(date)
    const weekKey = formatLocalIsoDate(weekStart)
    const set = weekMap.get(weekKey) ?? new Set<string>()
    set.add(workouts[index].date)
    weekMap.set(weekKey, set)
  })

  const earliestDate = workoutDates.reduce((min, date) =>
    date.getTime() < min.getTime() ? date : min
  )
  const firstWeekStart = startOfWeekMonday(earliestDate)
  const currentWeekStart = startOfWeekMonday(today)

  const weeks: WeekSummary[] = []
  for (
    let cursor = new Date(firstWeekStart);
    cursor.getTime() <= currentWeekStart.getTime();
    cursor = addDays(cursor, 7)
  ) {
    const key = formatLocalIsoDate(cursor)
    const daysWorked = weekMap.get(key)?.size ?? 0
    weeks.push({
      daysWorked,
      hasWorkout: daysWorked > 0,
      meetsGoal: daysWorked >= goalDays,
      isCurrentWeek: cursor.getTime() === currentWeekStart.getTime(),
    })
  }

  return {
    currentWorkoutStreak: computeCurrentStreak(weeks, (week) => week.hasWorkout),
    currentGoalStreak: computeCurrentStreak(weeks, (week) => week.meetsGoal),
    bestWorkoutStreak: computeBestStreak(weeks, (week) => week.hasWorkout),
    bestGoalStreak: computeBestStreak(weeks, (week) => week.meetsGoal),
  }
}
