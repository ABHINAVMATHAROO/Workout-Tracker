import { deleteField, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from './firebase'
import type { DietLog } from './diet/dietStreak'

export type UserData = {
  dietLog: DietLog
  /** Calories eaten per day. */
  dietTarget: number
  /** Calories per day after subtracting workouts. */
  netTarget: number
  /** Workout days per week. */
  workoutTarget: number
}

export const DEFAULT_USER_DATA: UserData = { dietLog: {}, dietTarget: 1800, netTarget: 1500, workoutTarget: 4 }

const isPositive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0

/** All of this lives on `users/{uid}`: `dietLog.{yyyy-mm-dd}`, `dietTargetKcal`, `netTargetKcal`, `workoutTargetDays`. */
export const watchUserData = (userId: string, onChange: (data: UserData) => void) =>
  onSnapshot(
    doc(db, 'users', userId),
    (snapshot) => {
      const data = snapshot.data()
      onChange({
        dietLog: Object.fromEntries(
          Object.entries(data?.dietLog ?? {}).filter((entry): entry is [string, number] => isPositive(entry[1]))
        ),
        dietTarget: isPositive(data?.dietTargetKcal) ? data.dietTargetKcal : DEFAULT_USER_DATA.dietTarget,
        netTarget: isPositive(data?.netTargetKcal) ? data.netTargetKcal : DEFAULT_USER_DATA.netTarget,
        workoutTarget: isPositive(data?.workoutTargetDays)
          ? Math.min(7, data.workoutTargetDays)
          : DEFAULT_USER_DATA.workoutTarget,
      })
    },
    (error) => console.error('Failed to load user data', error)
  )

const save = (userId: string, fields: Record<string, unknown>) =>
  setDoc(doc(db, 'users', userId), fields, { merge: true })

export const saveCalories = (userId: string, iso: string, calories: number) =>
  save(userId, { dietLog: { [iso]: calories } })

export const clearCalories = (userId: string, iso: string) => save(userId, { dietLog: { [iso]: deleteField() } })

export const saveDietTarget = (userId: string, calories: number) => save(userId, { dietTargetKcal: calories })

export const saveNetTarget = (userId: string, calories: number) => save(userId, { netTargetKcal: calories })

export const saveWorkoutTarget = (userId: string, days: number) => save(userId, { workoutTargetDays: days })
