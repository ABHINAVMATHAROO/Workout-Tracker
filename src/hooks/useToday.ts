import { useEffect, useState } from 'react'
import { formatLocalIsoDate } from '../dates'

const CHECK_MS = 30_000

const startOfToday = () => {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return now
}

/** The start of the current day. Moves on when the day does, including after the app was in the background. */
export const useToday = () => {
  const [today, setToday] = useState(startOfToday)

  useEffect(() => {
    const check = () =>
      setToday((prev) => {
        const next = startOfToday()
        return formatLocalIsoDate(next) === formatLocalIsoDate(prev) ? prev : next
      })
    // Phones pause timers in the background, so also check on the way back in.
    const timer = window.setInterval(check, CHECK_MS)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    window.addEventListener('pageshow', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
      window.removeEventListener('pageshow', check)
    }
  }, [])

  return today
}
