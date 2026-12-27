import { useEffect, useMemo, useRef, type Dispatch, type SetStateAction } from 'react'
import { doc, setDoc } from 'firebase/firestore'
import { formatLocalIsoDate, parseIsoDate, startOfWeekMonday } from '../dates'
import { db } from '../firebase'
import type { ProfileData } from './useAccount'
import type { Workout } from './useWorkouts'

type BestStreaks = {
  userId: string | null
  workouts: Workout[]
  goalDays: number
  bestWorkoutStreak: number
  bestGoalStreak: number
  profile: ProfileData | null
  setProfile: Dispatch<SetStateAction<ProfileData | null>>
}

/** Stores the best streaks on the profile. They only go down when a past week or the goal was changed. */
export const useBestStreaks = ({
  userId,
  workouts,
  goalDays,
  bestWorkoutStreak,
  bestGoalStreak,
  profile,
  setProfile,
}: BestStreaks) => {
  const weeklyCountsByWeek = useMemo(() => {
    const weekMap = new Map<string, Set<string>>()
    workouts.forEach((workout) => {
      const weekKey = formatLocalIsoDate(startOfWeekMonday(parseIsoDate(workout.date)))
      const set = weekMap.get(weekKey) ?? new Set<string>()
      set.add(workout.date)
      weekMap.set(weekKey, set)
    })
    const counts = new Map<string, number>()
    weekMap.forEach((set, key) => {
      counts.set(key, set.size)
    })
    return counts
  }, [workouts])

  const previousWeekCountsRef = useRef<Map<string, number> | null>(null)
  const previousGoalDaysRef = useRef<number | null>(null)

  useEffect(() => {
    if (!userId) {
      return
    }

    const storedWorkoutBest = profile?.bestWorkoutStreakWeeks ?? 0
    const storedGoalBest = profile?.bestGoalStreakWeeks ?? 0
    const nextWorkoutBest = bestWorkoutStreak
    const nextGoalBest = bestGoalStreak

    let allowDecreaseWrite = false
    const previousWeekCounts = previousWeekCountsRef.current
    if (previousWeekCounts) {
      previousWeekCounts.forEach((prevCount, weekKey) => {
        const nextCount = weeklyCountsByWeek.get(weekKey) ?? 0
        if (prevCount > 0 && nextCount === 0) {
          allowDecreaseWrite = true
        }
        if (prevCount >= goalDays && nextCount < goalDays) {
          allowDecreaseWrite = true
        }
      })
    }
    if (previousGoalDaysRef.current !== null && previousGoalDaysRef.current !== goalDays) {
      allowDecreaseWrite = true
    }

    previousWeekCountsRef.current = weeklyCountsByWeek
    previousGoalDaysRef.current = goalDays

    const hasIncrease =
      nextWorkoutBest > storedWorkoutBest || nextGoalBest > storedGoalBest
    const hasDecrease =
      nextWorkoutBest < storedWorkoutBest || nextGoalBest < storedGoalBest

    if (!hasIncrease && !(hasDecrease && allowDecreaseWrite)) {
      return
    }

    void setDoc(
      doc(db, 'users', userId),
      {
        bestWorkoutStreakWeeks: nextWorkoutBest,
        bestGoalStreakWeeks: nextGoalBest,
      },
      { merge: true }
    )

    setProfile((prev) => ({
      ...(prev ?? {}),
      bestWorkoutStreakWeeks: nextWorkoutBest,
      bestGoalStreakWeeks: nextGoalBest,
    }))
  }, [bestGoalStreak, bestWorkoutStreak, goalDays, profile, setProfile, userId, weeklyCountsByWeek])
}
