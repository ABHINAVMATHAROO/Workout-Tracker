import { useEffect, useState } from 'react'
import { collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { db } from '../firebase'

export type Workout = {
  date: string
  muscleGroups: string[]
}

const ERROR_MS = 6000

export const useWorkouts = (userId: string | null) => {
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    if (!userId) {
      setWorkouts([])
      return undefined
    }

    const workoutsQuery = query(collection(db, 'workouts'), where('userId', '==', userId))
    return onSnapshot(
      workoutsQuery,
      (snapshot) => {
        const next = snapshot.docs
          .map((docSnapshot) => docSnapshot.data() as Workout & { userId?: string })
          .map((data) => ({ date: data.date, muscleGroups: data.muscleGroups ?? [] }))
        setWorkouts(next)
      },
      (error) => console.error('Failed to load workouts', error)
    )
  }, [userId])

  useEffect(() => {
    if (!saveError) return undefined
    const timer = window.setTimeout(() => setSaveError(''), ERROR_MS)
    return () => window.clearTimeout(timer)
  }, [saveError])

  const toggleMuscle = async (date: string, group: string) => {
    if (!userId) {
      return
    }

    const current = workouts.find((workout) => workout.date === date)?.muscleGroups ?? []
    const muscleGroups = current.includes(group) ? current.filter((item) => item !== group) : [...current, group]
    const workoutRef = doc(db, 'workouts', `${userId}_${date}`)

    setSaveError('')
    try {
      if (muscleGroups.length === 0) {
        await deleteDoc(workoutRef)
      } else {
        await setDoc(workoutRef, { userId, date, muscleGroups, updatedAt: serverTimestamp() }, { merge: true })
      }
    } catch (error) {
      console.error('Failed to save workout', error)
      setSaveError('Workout not saved. Please try again.')
    }
  }

  return { workouts, toggleMuscle, saveError }
}
