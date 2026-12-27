import { addDays, formatRange } from '../dates'
import MonthlyWorkoutTimeBlurb from './MonthlyWorkoutTimeBlurb'

type AppHeaderProps = {
  displayName: string | null
  weekStart: Date
  monthLabel: string
  percentLabel: string
}

const MAX_GREETING_NAME = 12

/** First name only, and none at all if it would crowd the header. */
const getGreeting = (displayName: string | null | undefined) => {
  const firstName = displayName?.trim().split(/\s+/)[0] ?? ''
  return firstName && firstName.length <= MAX_GREETING_NAME ? `Hi, ${firstName}` : 'Hi'
}

export default function AppHeader({ displayName, weekStart, monthLabel, percentLabel }: AppHeaderProps) {
  return (
    <header className="hero">
      <div className="hero-intro">
        <p className="eyebrow">
          {getGreeting(displayName)}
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
        monthLabel={monthLabel}
        percentLabel={percentLabel}
      />
    </header>
  )
}
