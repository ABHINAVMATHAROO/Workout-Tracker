type StreakCardProps = {
  currentWorkoutStreak: number
  bestWorkoutStreak: number
  currentDietStreak: number
  bestDietStreak: number
}

export default function StreakCard({
  currentWorkoutStreak,
  bestWorkoutStreak,
  currentDietStreak,
  bestDietStreak,
}: StreakCardProps) {
  const streaks = [
    { label: 'Workout weeks', current: currentWorkoutStreak, best: bestWorkoutStreak },
    { label: 'Diet days', current: currentDietStreak, best: bestDietStreak },
  ]

  return (
    <section className="card">
      <div className="section-head section-head-inline">
        <div className="section-title">
          <h2 className="section-title-nowrap">Streak</h2>
        </div>
      </div>
      <div className="streak-split">
        {streaks.map(({ label, current, best }) => (
          <div className="streak-item" key={label}>
            <span className="streak-number">{current}</span>
            <div className="streak-copy">
              <span className="streak-title">{label}</span>
              <span className="streak-best">Best {best}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
