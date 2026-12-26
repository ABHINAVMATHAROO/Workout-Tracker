type MonthlyWorkoutTimeBlurbProps = {
  monthLabel: string
  percentLabel: string
}

export default function MonthlyWorkoutTimeBlurb({
  monthLabel,
  percentLabel,
}: MonthlyWorkoutTimeBlurbProps) {
  return (
    <p className="monthly-workout-blurb" aria-live="polite">
      <span>
        You spent <span className="monthly-workout-percent">{percentLabel}</span>{' '}
      </span>
      <span>of time working </span>
      <span>out in {monthLabel}.</span>
    </p>
  )
}
