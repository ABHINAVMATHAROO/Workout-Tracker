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
      You spent <span className="monthly-workout-percent">{percentLabel}</span> of time working out in{' '}
      {monthLabel}.
    </p>
  )
}
