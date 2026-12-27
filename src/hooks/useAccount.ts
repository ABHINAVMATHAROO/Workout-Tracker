import { useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db, googleProvider } from '../firebase'

type AuthStatus = 'signed-out' | 'loading' | 'pending-profile' | 'ready'

export type ProfileData = {
  bestWorkoutStreakWeeks?: number
  bestGoalStreakWeeks?: number
}

/** Google sign-in and the user's profile. */
export const useAccount = () => {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<ProfileData | null>(null)

  useEffect(
    () =>
      onAuthStateChanged(auth, async (nextUser) => {
        setUser(nextUser)
        if (!nextUser) {
          setStatus('signed-out')
          setProfile(null)
          return
        }

        setStatus('loading')
        try {
          const profileSnap = await getDoc(doc(db, 'users', nextUser.uid))
          if (!profileSnap.exists()) {
            setStatus('pending-profile')
            return
          }

          setProfile(profileSnap.data() as ProfileData)
          setStatus('ready')
        } catch (error) {
          console.error('Failed to load profile', error)
          setStatus('pending-profile')
        }
      }),
    []
  )

  const signIn = async () => {
    setStatus('loading')
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (error) {
      // Also happens when the Google window is closed: go back to the sign-in button.
      console.error('Failed to sign in', error)
      setStatus('signed-out')
    }
  }

  const createProfile = async () => {
    if (!user) {
      return
    }

    // Merge: this screen also appears when an existing profile fails to load,
    // and a plain write would then erase that user's diet log.
    await setDoc(
      doc(db, 'users', user.uid),
      {
        userId: user.uid,
        email: user.email ?? '',
        name: user.displayName ?? '',
        photoUrl: user.photoURL ?? '',
        bestWorkoutStreakWeeks: 0,
        bestGoalStreakWeeks: 0,
        createdAt: serverTimestamp(),
      },
      { merge: true }
    )
    setProfile({ bestWorkoutStreakWeeks: 0, bestGoalStreakWeeks: 0 })
    setStatus('ready')
  }

  const declineProfile = () => signOut(auth)

  return { status, user, profile, setProfile, signIn, createProfile, declineProfile }
}
