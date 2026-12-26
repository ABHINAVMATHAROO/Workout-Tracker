/** Calories logged per day, keyed by yyyy-mm-dd. */
export type DietLog = Record<string, number>

export const isOnTarget = (calories: number | undefined, target: number | null) =>
  calories !== undefined && target !== null && calories <= target

const previousDay = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10)
}

/** Consecutive days logged within target. Today only counts once it is logged. */
export const calculateDietStreak = (log: DietLog, target: number | null, todayIso: string) => {
  let best = 0
  let run = 0
  let last = ''
  Object.keys(log)
    .filter((iso) => iso <= todayIso && isOnTarget(log[iso], target))
    .sort()
    .forEach((iso) => {
      run = previousDay(iso) === last ? run + 1 : 1
      best = Math.max(best, run)
      last = iso
    })

  const anchor = log[todayIso] === undefined ? previousDay(todayIso) : todayIso
  return { current: last === anchor ? run : 0, best }
}
