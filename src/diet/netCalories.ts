import { isOnTarget } from './dietStreak.ts'

/** Rough calories burned by a logged workout. */
export const WORKOUT_BURN = 400

/** Calories left after a workout. A day without logged calories has no net, even with a workout. */
export const getNetCalories = (calories: number | undefined, hasWorkout: boolean) =>
  calories === undefined ? undefined : Math.max(0, calories - (hasWorkout ? WORKOUT_BURN : 0))

/** Days logged below this are most likely only half logged, so they never count as a deficit. */
export const MIN_FULL_DAY = 1000

export const isHalfLogged = (calories: number | undefined) => calories !== undefined && calories < MIN_FULL_DAY

export const isDeficit = (calories: number | undefined, hasWorkout: boolean, netTarget: number) =>
  !isHalfLogged(calories) && isOnTarget(getNetCalories(calories, hasWorkout), netTarget)
