import { useState } from 'react'

type TargetsCardProps = {
  workoutTarget: number
  dietTarget: number
  netTarget: number
  onSaveWorkoutTarget: (days: number) => Promise<void>
  onSaveDietTarget: (calories: number) => Promise<void>
  onSaveNetTarget: (calories: number) => Promise<void>
}

export default function TargetsCard({
  workoutTarget,
  dietTarget,
  netTarget,
  onSaveWorkoutTarget,
  onSaveDietTarget,
  onSaveNetTarget,
}: TargetsCardProps) {
  const [message, setMessage] = useState('')

  const targets = [
    { name: 'Workout', unit: 'days a week', value: workoutTarget, step: 1, min: 1, max: 7, onSave: onSaveWorkoutTarget },
    { name: 'Intake', unit: 'kcal a day', value: dietTarget, step: 50, min: 500, max: 6000, onSave: onSaveDietTarget },
    { name: 'Net', unit: 'kcal after workouts', value: netTarget, step: 50, min: 500, max: 6000, onSave: onSaveNetTarget },
  ]

  const save = async (action: Promise<void>) => {
    setMessage('')
    try {
      await action
    } catch (error) {
      console.error('Failed to save target', error)
      setMessage('Could not save. Check your connection and try again.')
    }
  }

  return (
    <section className="card">
      <div className="section-head section-head-inline">
        <div className="section-title">
          <h2 className="section-title-nowrap">Targets</h2>
        </div>
      </div>
      {targets.map(({ name, unit, value, step, min, max, onSave }) => {
        const change = (amount: number) => void save(onSave(Math.max(min, Math.min(max, value + amount))))
        return (
          <div className="target-row" key={name} role="group" aria-label={`${name} target`}>
            <div>
              <p className="target-name">{name}</p>
              <p className="target-unit">{unit}</p>
            </div>
            <div className="target-stepper">
              <button
                type="button"
                aria-label={`Lower ${name.toLowerCase()} target`}
                disabled={value <= min}
                onClick={() => change(-step)}
              >
                −
              </button>
              <span aria-live="polite">{value.toLocaleString('en-US')}</span>
              <button
                type="button"
                aria-label={`Raise ${name.toLowerCase()} target`}
                disabled={value >= max}
                onClick={() => change(step)}
              >
                +
              </button>
            </div>
          </div>
        )
      })}
      <p className="log-diet-message" role="status">
        {message}
      </p>
    </section>
  )
}
