const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const WEEKDAY = String.raw`\b(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*[,.]?\s+`
const MONTH = `(${MONTHS.join('|')})[a-z]*`
const DAY_FIRST = new RegExp(`${WEEKDAY}(\\d{1,2})\\s+${MONTH}\\b`, 'i')
const MONTH_FIRST = new RegExp(`${WEEKDAY}${MONTH}\\s+(\\d{1,2})\\b`, 'i')

const pad = (value: number) => String(value).padStart(2, '0')

/** Finds a date such as "Thu, 24 Dec" and returns its latest occurrence up to today. */
export const parseMessageDate = (text: string, todayIso: string) => {
  const dayFirst = text.match(DAY_FIRST)
  const monthFirst = text.match(MONTH_FIRST)
  if (!dayFirst && !monthFirst) return null
  const day = Number(dayFirst ? dayFirst[1] : monthFirst![2])
  const month = MONTHS.indexOf((dayFirst ? dayFirst[2] : monthFirst![1]).toLowerCase())

  const thisYear = Number(todayIso.slice(0, 4))
  for (const year of [thisYear, thisYear - 1]) {
    const isReal = new Date(Date.UTC(year, month, day)).getUTCDate() === day
    const iso = `${year}-${pad(month + 1)}-${pad(day)}`
    if (isReal && day > 0 && iso <= todayIso) return iso
  }
  return null
}
