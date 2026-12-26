/** Rough calories burned by a logged workout. */
export const WORKOUT_BURN = 400

/** Calories left after a workout. A day without logged calories has no net, even with a workout. */
export const getNetCalories = (calories: number | undefined, hasWorkout: boolean) =>
  calories === undefined ? undefined : Math.max(0, calories - (hasWorkout ? WORKOUT_BURN : 0))
