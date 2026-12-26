import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore'
import { auth, db, googleProvider } from './firebase'
import MuscleMapSvg from './MuscleMapSvg'
import { calculateStreaks } from './streakCalculator'
import AuthScreen from './AuthScreen'
import { type HyperspeedOptions } from './hyperspeed/background'
import StreakCard from './components/StreakCard'
import FloatingModeNav, { type AppMode } from './components/FloatingModeNav'
import MonthlyWorkoutTimeBlurb from './components/MonthlyWorkoutTimeBlurb'
import LogModeView from './components/LogModeView'
import LogDietCard from './components/LogDietCard'
import AnalyseModeView from './components/AnalyseModeView'
import { calculateDietStreak, isOnTarget } from './diet/dietStreak'
import { DEFAULT_DIET_TARGET, saveCalories, saveDietTarget, watchDiet, type DietData } from './diet/dietStore'

const MUSCLE_CATEGORIES = {
  Push: ['Chest', 'Triceps', 'Shoulder'],
  Pull: ['Back', 'Biceps', 'Forearms'],
  Other: ['Legs', 'Core'],
} as const

const hyperspeedOptions: HyperspeedOptions = {
  distortion: 'turbulentDistortion',
  length: 400,
  roadWidth: 10,
  islandWidth: 2,
  lanesPerRoad: 3,
  fov: 90,
  fovSpeedUp: 150,
  speedUp: 2,
  carLightsFade: 0.4,
  totalSideLightSticks: 20,
  lightPairsPerRoadWay: 40,
  shoulderLinesWidthPercentage: 0.05,
  brokenLinesWidthPercentage: 0.1,
  brokenLinesLengthPercentage: 0.5,
  lightStickWidth: [0.12, 0.5],
  lightStickHeight: [1.3, 1.7],
  movingAwaySpeed: [60, 80],
  movingCloserSpeed: [-120, -160],
  carLightsLength: [12, 80],
  carLightsRadius: [0.05, 0.14],
  carWidthPercentage: [0.3, 0.5],
  carShiftX: [-0.8, 0.8],
  carFloorSeparation: [0, 5],
  colors: {
    roadColor: 0x04070f,
    islandColor: 0x0a1020,
    background: 0x0a1020,
    shoulderLines: 0xaeea00,
    brokenLines: 0xffb300,
    leftCars: [0xaeea00, 0xffb300],
    rightCars: [0x4dd0e1, 0xffb300],
    sticks: 0x4dd0e1,
  },
}

type Workout = {
  date: string
  muscleGroups: string[]
}

type MuscleCounts = Map<string, number>

const pad = (value: number) => String(value).padStart(2, '0')

const formatLocalIsoDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const parseIsoDate = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

const startOfWeekMonday = (date: Date) => {
  const dayIndex = (date.getDay() + 6) % 7
  const start = new Date(date)
  start.setDate(date.getDate() - dayIndex)
  start.setHours(0, 0, 0, 0)
  return start
}

const addDays = (date: Date, amount: number) => {
  const next = new Date(date)
  next.setDate(date.getDate() + amount)
  return next
}

const formatWeekday = (date: Date) =>
  new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date)

const formatRange = (start: Date, end: Date) => {
  const startFmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(start)
  const endFmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(end)
  return `${startFmt} - ${endFmt}`
}

const formatShortDate = (date: Date) =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date)

const getCount = (counts: MuscleCounts, group: string) => counts.get(group) ?? 0

type MuscleMapProps = {
  weeklyCounts: MuscleCounts
  selectedGroups: string[]
  view: 'front' | 'back'
  onToggle: (group: string) => void
  onFlip: () => void
}

function MuscleMap({ weeklyCounts, selectedGroups, view, onToggle, onFlip }: MuscleMapProps) {
  const workedGroups = useMemo(
    () => new Set(Array.from(weeklyCounts.keys()).filter((group) => getCount(weeklyCounts, group) > 0)),
    [weeklyCounts]
  )

  return (
    <MuscleMapSvg
      workedGroups={workedGroups}
      selectedGroups={new Set(selectedGroups)}
      view={view}
      onToggle={onToggle}
      onFlip={onFlip}
    />
  )
}

type AuthStatus = 'signed-out' | 'loading' | 'pending-profile' | 'ready'

type ProfileData = {
  bestWorkoutStreakWeeks?: number
  bestGoalStreakWeeks?: number
}

const signInWithGoogle = async (setAuthStatus: (status: AuthStatus) => void) => {
  setAuthStatus('loading')
  await signInWithPopup(auth, googleProvider)
}

const EMPTY_DIET: DietData = { log: {}, target: DEFAULT_DIET_TARGET }

const CoachModeView = lazy(() => import('./train/CoachModeView'))

export default function App() {
  const today = useMemo(() => {
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    return now
  }, [])

  const [goalDays, setGoalDays] = useState(4)
  const [appMode, setAppMode] = useState<AppMode>('log')
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [diet, setDiet] = useState<DietData>(EMPTY_DIET)
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<User | null>(null)
  const [pendingProfile, setPendingProfile] = useState<User | null>(null)
  const [profileData, setProfileData] = useState<ProfileData | null>(null)
  const [showAllMuscleHighlights, setShowAllMuscleHighlights] = useState(false)
  const [muscleView, setMuscleView] = useState<'front' | 'back'>('front')
  const [showGoalDialog, setShowGoalDialog] = useState(false)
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

  const workoutsThisWeekSet = useMemo(() => {
    const set = new Set<string>()
    workoutsThisWeek.forEach((workout) => set.add(workout.date))
    return set
  }, [workoutsThisWeek])

  const workoutDateSet = useMemo(() => {
    const set = new Set<string>()
    workouts.forEach((workout) => set.add(workout.date))
    return set
  }, [workouts])

  const daysWorked = workoutsThisWeekSet.size
  const daysToGo = Math.max(0, goalDays - daysWorked)
  const daysOverGoal = Math.max(0, daysWorked - goalDays)
  const goalBoxCount = Math.max(7, goalDays)
  const { currentWorkoutStreak, bestWorkoutStreak, bestGoalStreak } =
    useMemo(() => calculateStreaks(workouts, goalDays, today), [workouts, goalDays, today])
  const bestWorkoutDisplay = bestWorkoutStreak

  const [selectedDate, setSelectedDate] = useState(() => formatLocalIsoDate(today))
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
    () => new Set(Array.from(weeklyMuscleCounts.keys()).filter((group) => getCount(weeklyMuscleCounts, group) > 0)),
    [weeklyMuscleCounts]
  )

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
  const dietDateSet = useMemo(
    () => new Set(Object.keys(diet.log).filter((iso) => isOnTarget(diet.log[iso], diet.target))),
    [diet]
  )
  const dietStreak = useMemo(
    () => calculateDietStreak(diet.log, diet.target, formatLocalIsoDate(today)),
    [diet, today]
  )

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser)
      if (!nextUser) {
        setAuthStatus('signed-out')
        setWorkouts([])
        setDiet(EMPTY_DIET)
        setProfileData(null)
        return
      }

      setAuthStatus('loading')
      const profileRef = doc(db, 'users', nextUser.uid)
      try {
        const profileSnap = await getDoc(profileRef)
        if (!profileSnap.exists()) {
          setPendingProfile(nextUser)
          setAuthStatus('pending-profile')
          return
        }

        setPendingProfile(null)
        setProfileData(profileSnap.data() as ProfileData)
        setAuthStatus('ready')
      } catch (error) {
        console.error('Failed to load profile', error)
        setPendingProfile(nextUser)
        setAuthStatus('pending-profile')
      }
    })

    return unsubscribe
  }, [])

  useEffect(() => {
    if (!user || authStatus !== 'ready') {
      return undefined
    }

    const workoutsRef = collection(db, 'workouts')
    const workoutsQuery = query(workoutsRef, where('userId', '==', user.uid))
    return onSnapshot(workoutsQuery, (snapshot) => {
      const next = snapshot.docs
        .map((docSnapshot) => docSnapshot.data() as Workout & { userId?: string })
        .map((data) => ({ date: data.date, muscleGroups: data.muscleGroups ?? [] }))
      setWorkouts(next)
    })
  }, [authStatus, user])

  useEffect(() => {
    if (!user || authStatus !== 'ready') {
      return undefined
    }
    return watchDiet(user.uid, setDiet)
  }, [authStatus, user])

  useEffect(() => {
    if (!user || authStatus !== 'ready') {
      return
    }

    const storedWorkoutBest = profileData?.bestWorkoutStreakWeeks ?? 0
    const storedGoalBest = profileData?.bestGoalStreakWeeks ?? 0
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
      doc(db, 'users', user.uid),
      {
        bestWorkoutStreakWeeks: nextWorkoutBest,
        bestGoalStreakWeeks: nextGoalBest,
      },
      { merge: true }
    )

    setProfileData((prev) => ({
      ...(prev ?? {}),
      bestWorkoutStreakWeeks: nextWorkoutBest,
      bestGoalStreakWeeks: nextGoalBest,
    }))
  }, [authStatus, bestGoalStreak, bestWorkoutStreak, goalDays, profileData, user, weeklyCountsByWeek])

  const handleGoogleSignIn = async () => {
    await signInWithGoogle(setAuthStatus)
  }

  const handleProfileCreate = async () => {
    if (!pendingProfile) {
      return
    }

    // Merge: this screen also appears when an existing profile fails to load,
    // and a plain write would then erase that user's diet log.
    await setDoc(
      doc(db, 'users', pendingProfile.uid),
      {
        userId: pendingProfile.uid,
        email: pendingProfile.email ?? '',
        name: pendingProfile.displayName ?? '',
        photoUrl: pendingProfile.photoURL ?? '',
        bestWorkoutStreakWeeks: 0,
        bestGoalStreakWeeks: 0,
        createdAt: serverTimestamp(),
      },
      { merge: true }
    )
    setProfileData({ bestWorkoutStreakWeeks: 0, bestGoalStreakWeeks: 0 })
    setPendingProfile(null)
    setAuthStatus('ready')
  }

  const handleProfileDecline = async () => {
    await signOut(auth)
  }

  const toggleDayMuscle = (group: string) => {
    if (!user) {
      return
    }

    const existing = workouts.find((workout) => workout.date === selectedDate)
    const updatedMuscles = existing?.muscleGroups.includes(group)
      ? existing.muscleGroups.filter((item) => item !== group)
      : [...(existing?.muscleGroups ?? []), group]

    const docId = `${user.uid}_${selectedDate}`
    const workoutRef = doc(db, 'workouts', docId)

    if (updatedMuscles.length === 0) {
      void deleteDoc(workoutRef)
      return
    }

    void setDoc(
      workoutRef,
      {
        userId: user.uid,
        date: selectedDate,
        muscleGroups: updatedMuscles,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    )
  }

  if (authStatus === 'loading') {
    return (
      <AuthScreen
        variant="loading"
        onSignIn={handleGoogleSignIn}
        onCreateProfile={handleProfileCreate}
        onDeclineProfile={handleProfileDecline}
        effectOptions={hyperspeedOptions}
      />
    )
  }

  if (authStatus === 'signed-out') {
    return (
      <AuthScreen
        variant="signed-out"
        onSignIn={handleGoogleSignIn}
        onCreateProfile={handleProfileCreate}
        onDeclineProfile={handleProfileDecline}
        effectOptions={hyperspeedOptions}
      />
    )
  }

  if (authStatus === 'pending-profile' && pendingProfile) {
    return (
      <AuthScreen
        variant="pending-profile"
        onSignIn={handleGoogleSignIn}
        onCreateProfile={handleProfileCreate}
        onDeclineProfile={handleProfileDecline}
        effectOptions={hyperspeedOptions}
      />
    )
  }

  return (
    <>
    <div className="app">
      <header className="hero">
        <div>
          <p className="eyebrow">
            {user?.displayName ? `Hi, ${user.displayName}` : 'Weekly focus'}
          </p>
          <h1 className="brand">
            <img
              className="brand-mark"
              src={`${import.meta.env.BASE_URL}cadax.svg`}
              alt=""
            />
            CADAX
          </h1>
          <p className="subhead">{formatRange(weekStart, addDays(weekStart, 6))}</p>
        </div>
        <MonthlyWorkoutTimeBlurb
          monthLabel={currentMonthLabel}
          percentLabel={monthlyWorkoutTimePercentLabel}
        />
      </header>

      {appMode === 'log' ? (
        <LogModeView
          weekDates={weekDates}
          today={today}
          selectedDate={selectedDate}
          daysWorked={daysWorked}
          workoutDateSet={workoutDateSet}
          dietDateSet={dietDateSet}
          dietCard={
            user ? (
              <LogDietCard
                selectedDate={selectedDate}
                todayIso={formatLocalIsoDate(today)}
                formatDateLabel={(iso) => formatShortDate(parseIsoDate(iso))}
                log={diet.log}
                target={diet.target}
                onSaveCalories={(iso, calories) => saveCalories(user.uid, iso, calories)}
                onSaveTarget={(target) => saveDietTarget(user.uid, target)}
              />
            ) : null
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
          daysToGo={daysToGo}
          daysOverGoal={daysOverGoal}
          goalDays={goalDays}
          goalBoxCount={goalBoxCount}
          onEditGoal={() => setShowGoalDialog(true)}
        />
      ) : appMode === 'analyse' ? (
        <>
          <StreakCard
            currentWorkoutStreak={currentWorkoutStreak}
            bestWorkoutStreak={bestWorkoutDisplay}
            currentDietStreak={dietStreak.current}
            bestDietStreak={dietStreak.best}
          />
          <AnalyseModeView
            historyWeeks={historyWeeks}
            goalDays={goalDays}
            dietDates={dietDates}
            dietLog={diet.log}
            dietTarget={diet.target}
            formatShortDate={formatShortDate}
            formatLocalIsoDate={formatLocalIsoDate}
          />
        </>
      ) : (
        <Suspense
          fallback={
            <section className="card">
              <p className="muted">Loading coach mode...</p>
            </section>
          }
        >
          <CoachModeView userId={user?.uid ?? null} />
        </Suspense>
      )}
    </div>
    <FloatingModeNav mode={appMode} onChangeMode={setAppMode} />
    {appMode === 'log' && showGoalDialog ? (
      <div className="dialog-backdrop" role="presentation" onClick={() => setShowGoalDialog(false)}>
        <div
          className="dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="goal-dialog-title"
          onClick={(event) => event.stopPropagation()}
        >
          <h3 id="goal-dialog-title">Set weekly target</h3>
          <p className="muted">How many days you want to work out every week?</p>
          <div className="goal-slider">
            <input
              type="range"
              min={1}
              max={7}
              value={goalDays}
              onChange={(event) => setGoalDays(Number(event.target.value))}
            />
            <div className="goal-slider-footer">
              <span className="goal-slider-value">{goalDays} days</span>
              <button type="button" className="ghost" onClick={() => setShowGoalDialog(false)}>
                Save and close
              </button>
            </div>
          </div>
        </div>
      </div>
    ) : null}
    </>
  )
}
