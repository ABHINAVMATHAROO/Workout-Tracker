type CalorieStepperProps = {
  value: string
  onChange: (value: string) => void
  label: string
}

const STEP = 50
export const MAX_CALORIES = 20000

export const parseCalorieInput = (value: string) => {
  const calories = Number(value)
  return Number.isInteger(calories) && calories > 0 && calories <= MAX_CALORIES ? calories : null
}

export default function CalorieStepper({ value, onChange, label }: CalorieStepperProps) {
  const step = (amount: number) =>
    onChange(String(Math.max(0, Math.min(MAX_CALORIES, (Number(value) || 0) + amount))))

  return (
    <div className="calorie-stepper">
      <button type="button" onClick={() => step(-STEP)} aria-label={`Decrease by ${STEP}`}>
        −
      </button>
      <label>
        <input
          type="text"
          inputMode="numeric"
          aria-label={label}
          placeholder="0"
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 5))}
        />
        <span>kcal</span>
      </label>
      <button type="button" onClick={() => step(STEP)} aria-label={`Increase by ${STEP}`}>
        +
      </button>
    </div>
  )
}
