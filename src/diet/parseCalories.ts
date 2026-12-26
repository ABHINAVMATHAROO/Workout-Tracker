import { parseTable } from './parseTable.ts'

/**
 * Turns the OCR text of a food message into a calorie total.
 *
 * A table with a kcal column is read by parseTable; its stated total is used, or the sum of
 * its rows when no total is visible. Any other message follows these rules, in order:
 * 1. Targets, remaining and burned calories are ignored, as is "per 100 g" info.
 * 2. "1,850 / 2,000 kcal" counts as 1,850. A range such as "300-350 kcal" counts as its midpoint.
 * 3. If the message states a total, that total is used (the last one, if it is restated).
 * 4. Otherwise per-meal totals are added up.
 * 5. Otherwise every item is added up. When a meal line equals the sum of the items listed
 *    under it, those items are not counted a second time.
 */

export type CalorieItem = { label: string; calories: number }

export type CalorieParseResult = {
  total: number
  rule: 'total' | 'meal-totals' | 'items'
  items: CalorieItem[]
}

type Entry = CalorieItem & { hasTotal: boolean; meal: string | null }

const UNIT = String.raw`(?:k\s?[ceo]a[l1i|]s?|calories|calorie|cals?)(?![a-z])`
const NUMBER = String.raw`\d{1,3}(?:[,. ]\d{3})+(?!\d)|\d+(?:\.\d{1,2})?`

const AMOUNT_THEN_UNIT = new RegExp(`(?<![\\d.,])(${NUMBER})\\s*${UNIT}`, 'i')
const UNIT_THEN_AMOUNT = new RegExp(
  `${UNIT}(?:\\s*\\([^)]*\\))?\\s*(?:[:=~-]|is|are|was)?\\s*(?:about|approx\\.?|around)?\\s*[~=]?\\s*(${NUMBER})(?!\\s*(?:g|mg|ml)\\b)`,
  'i'
)
const PLAIN_AMOUNT = new RegExp(`(?<![\\d.,])(${NUMBER})(?!\\s*(?:g|mg|ml|kj|%)(?![a-z]))`, 'gi')
const CONSUMED_OF_TARGET = new RegExp(
  `(${NUMBER})\\s*(?:${UNIT})?\\s*(?:\\/|\\bof\\b|\\bout of\\b)\\s*(?:${NUMBER})\\s*${UNIT}(?:\\s*(?:daily\\s*)?(?:goal|target|limit|budget))?`,
  'gi'
)
const RANGE = new RegExp(`(${NUMBER})\\s*(?:-|–|—|to)\\s*(${NUMBER})(?=\\s*${UNIT})`, 'gi')

const TOTAL = /\b(?:sub|grand\s*)?tota[l1i|]s?\b|\boverall\b|\bin all\b|\baltogether\b/i
const NOT_INTAKE =
  /\b(?:target|goal|limit|budget|remaining|left|burn(?:ed)?|deficit|surplus|maintenance|bmr|tdee)\b|\bper\s*100/i
const OTHER_NUTRIENT = /\b(?:protein|carbs?|carbohydrates?|fat|fibre|fiber|sugar|sodium|water|steps)\b/i
const MEAL =
  /\b(breakfast|brunch|lunch|dinner|supper|snacks?|dessert|pre[- ]?workout|post[- ]?workout|morning|afternoon|evening)\b/i

const toNumber = (raw: string) => {
  const isGrouped = /^\d{1,3}(?:[,. ]\d{3})+$/.test(raw)
  return Math.round(Number(isGrouped ? raw.replace(/[,. ]/g, '') : raw))
}

/** OCR commonly reads 0 as O and 1 as l or I when they sit next to digits. */
const repairDigits = (text: string) =>
  text.replace(/(?<=\d[,.]?\d*)[oO](?=[\d,.oO\s]|$)/g, '0').replace(/(?<=\d,?)[lI](?=\d)/g, '1')

const splitClauses = (line: string) =>
  line.split(/[;|•()[\]]|,(?!\d{3})|\.\s+|\s\+\s/).filter((clause) => /[a-z\d]/i.test(clause))

const cleanLabel = (text: string) =>
  text
    .replace(/[^\p{L}\p{N}%&'/ ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const readAmount = (clause: string) => {
  const match = clause.match(AMOUNT_THEN_UNIT) ?? clause.match(UNIT_THEN_AMOUNT)
  if (!match) return null
  return { calories: toNumber(match[1]), label: cleanLabel(clause.replace(match[0], ' ')) }
}

const readPlainAmount = (clause: string) => {
  const values = [...clause.matchAll(PLAIN_AMOUNT)].map((match) => toNumber(match[1]))
  return values.find((value) => value >= 100) ?? null
}

const readEntries = (text: string) => {
  const entries: Entry[] = []
  let pendingLabel = ''
  let pendingTotal = false

  repairDigits(text)
    .split(/\r?\n/)
    .forEach((rawLine) => {
      let line = rawLine.trim()
      if (!line) return
      line = line
        .replace(CONSUMED_OF_TARGET, '$1 kcal')
        .replace(RANGE, (whole, low: string, high: string) => {
          const [from, to] = [toNumber(low), toNumber(high)]
          // "Item 2 - 140 kcal" is a list number, not a range.
          return from >= 50 && to > from && to <= from * 2 ? String(Math.round((from + to) / 2)) : whole
        })
      // "140 + 120 = 260 kcal": only the result counts.
      if (line.includes('=')) {
        const result = line.slice(line.lastIndexOf('=') + 1)
        if (readAmount(result)) {
          line = `${line.slice(0, line.indexOf('=')).replace(/[\d+()]|kcal|cal/gi, ' ')} ${result}`
        }
      }

      let foundInLine = false
      let lineLabel = ''
      splitClauses(line).forEach((clause) => {
        const isTotal = TOTAL.test(clause)
        if (NOT_INTAKE.test(clause)) {
          pendingTotal = false
          foundInLine = true
          return
        }
        let amount = readAmount(clause)
        if (!amount && (isTotal || pendingTotal) && !OTHER_NUTRIENT.test(clause)) {
          const calories = readPlainAmount(clause)
          if (calories !== null) amount = { calories, label: cleanLabel(clause.replace(/[\d,.]+/g, ' ')) }
        }
        if (!amount) {
          if (isTotal && !OTHER_NUTRIENT.test(clause)) pendingTotal = true
          lineLabel = `${lineLabel} ${cleanLabel(clause)}`.trim()
          return
        }

        foundInLine = true
        const label = `${lineLabel} ${amount.label}`.trim() || pendingLabel
        if (amount.calories > 0 && amount.calories <= 20000) {
          entries.push({
            label: label || 'Item',
            calories: amount.calories,
            hasTotal: isTotal || pendingTotal,
            meal: label.match(MEAL)?.[1].toLowerCase() ?? null,
          })
        }
        pendingTotal = false
        lineLabel = ''
      })
      pendingLabel = foundInLine ? '' : cleanLabel(line)
    })

  return entries
}

const toItems = (entries: Entry[]): CalorieItem[] =>
  entries.map(({ label, calories }) => ({ label, calories }))

const sum = (entries: Entry[]) => entries.reduce((total, entry) => total + entry.calories, 0)

const dropItemsAlreadyInMeal = (entries: Entry[]) => {
  const kept: Entry[] = []
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index]
    kept.push(entry)
    if (!entry.meal) continue
    let end = index + 1
    while (end < entries.length && !entries[end].meal) end += 1
    const children = entries.slice(index + 1, end)
    if (children.length > 0 && Math.abs(sum(children) - entry.calories) <= entry.calories * 0.05) {
      index = end - 1
    }
  }
  return kept
}

export const sumItems = (items: CalorieItem[]) => items.reduce((total, item) => total + item.calories, 0)

const parseTableTotal = (text: string): CalorieParseResult | null => {
  const table = parseTable(text)
  if (!table) return null
  const { items, statedTotals } = table
  const itemSum = sumItems(items)
  if (statedTotals.length === 0) return { total: itemSum, rule: 'items', items }
  // If the box and the Total row disagree, one was misread: trust the one nearer the items.
  const total =
    items.length === 0
      ? statedTotals[0]
      : statedTotals.reduce((best, next) => (Math.abs(next - itemSum) < Math.abs(best - itemSum) ? next : best))
  return { total, rule: 'total', items }
}

export const parseCalories = (text: string): CalorieParseResult | null => {
  const fromTable = parseTableTotal(repairDigits(text))
  if (fromTable) return fromTable

  const entries = readEntries(text)
  if (entries.length === 0) return null

  const dayTotals = entries.filter((entry) => entry.hasTotal && !entry.meal)
  if (dayTotals.length > 0) {
    const total = dayTotals[dayTotals.length - 1]
    const items = dropItemsAlreadyInMeal(entries.filter((entry) => !entry.hasTotal))
    return { total: total.calories, rule: 'total', items: toItems(items) }
  }

  const mealTotals = entries.filter((entry) => entry.hasTotal)
  if (mealTotals.length > 0) {
    return { total: sum(mealTotals), rule: 'meal-totals', items: toItems(mealTotals) }
  }

  const items = dropItemsAlreadyInMeal(entries)
  return { total: sum(items), rule: 'items', items: toItems(items) }
}
