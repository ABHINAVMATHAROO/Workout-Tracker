import { deleteField, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import type { DietLog } from './dietStreak'

export type DietData = { log: DietLog; target: number }

export const DEFAULT_DIET_TARGET = 1800

const isCalories = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0

/** Diet data lives on the user's own document: `dietLog.{yyyy-mm-dd}` and `dietTargetKcal`. */
export const watchDiet = (userId: string, onChange: (data: DietData) => void) =>
  onSnapshot(
    doc(db, 'users', userId),
    (snapshot) => {
      const data = snapshot.data()
      const log = Object.fromEntries(
        Object.entries(data?.dietLog ?? {}).filter((entry): entry is [string, number] => isCalories(entry[1]))
      )
      onChange({ log, target: isCalories(data?.dietTargetKcal) ? data.dietTargetKcal : DEFAULT_DIET_TARGET })
    },
    (error) => console.error('Failed to load diet log', error)
  )

export const saveCalories = (userId: string, iso: string, calories: number | null) =>
  setDoc(
    doc(db, 'users', userId),
    { dietLog: { [iso]: calories === null ? deleteField() : calories } },
    { merge: true }
  )

export const saveDietTarget = (userId: string, target: number) =>
  setDoc(doc(db, 'users', userId), { dietTargetKcal: target }, { merge: true })
