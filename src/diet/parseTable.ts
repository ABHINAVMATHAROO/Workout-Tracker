import type { CalorieItem } from './parseCalories'

/**
 * Reads the "Item / kcal / Protein" table and the "Calories ~1,500" summary box.
 *
 * Columns are found by counting values from the end of the row, not by their unit, because
 * OCR often reads the unit in "9 g" as a digit ("99"). The total can appear in the box, in
 * the table's last row, or both; either may be hidden or misread, so the caller gets every
 * stated total along with the items.
 */

export type CalorieTable = { items: CalorieItem[]; statedTotals: number[] }

const CALORIE_COLUMN = /^(?:k?cals?|kcai|keal|calories|energy)$/i
const VALUE_COLUMN = /^(?:k?cals?|kcai|keal|calories|energy|protein|carbs?|fats?|fib(?:re|er)|sugar)$/i
const NAME_COLUMN = /^(?:\W?tem|[i1l|]tems?|food|dish|meal)$/i
const TOTAL_ROW = /(?:^|\W)t?ota[l1i|]?(?:\W|$)/i
const AMOUNT = String.raw`[~=≈-]*(\d{1,3}(?:[,.]\d{3})+|\d+)`
const OTHER_VALUE = String.raw`\s+[^\w\s]*[\dOo][\dOo.,]*[^\w\s]*(?:[g9¢]+|\s[g9¢])?`

type Columns = { hasName: boolean; before: number; after: number }

const readColumns = (line: string): Columns | null => {
  const words = line.split(/\s+/).filter(Boolean)
  const hasName = words.length > 0 && NAME_COLUMN.test(words[0])
  const values = hasName ? words.slice(1) : words
  const calories = values.findIndex((word) => CALORIE_COLUMN.test(word))
  if (calories < 0 || !values.every((word) => VALUE_COLUMN.test(word))) return null
  return { hasName, before: calories, after: values.length - 1 - calories }
}

const toCalories = (raw: string) => Number(raw.replace(/[,.]/g, ''))

const readRow = (line: string, { hasName, before, after }: Columns) => {
  const pattern = `^${hasName ? '(.*?[^\\s~=≈-].*?)' : '()'}${OTHER_VALUE.repeat(before)}${
    hasName || before > 0 ? '\\s+' : '\\s*'
  }${AMOUNT}(?:\\s?kcal)?${OTHER_VALUE.repeat(after)}\\s*$`
  const match = (hasName || before === 0 ? line : ` ${line}`).match(new RegExp(pattern, 'i'))
  return match ? { label: match[1].trim(), calories: toCalories(match[2]) } : null
}

const cleanLabel = (label: string) => label.replace(/[^\p{L}\p{N}%&'()+,/ .-]+/gu, ' ').replace(/\s+/g, ' ').trim()

export const parseTable = (text: string): CalorieTable | null => {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const items: CalorieItem[] = []
  const statedTotals: number[] = []

  for (let index = 0; index < lines.length; index += 1) {
    const columns = readColumns(lines[index])
    if (!columns) continue

    if (!columns.hasName) {
      const box = readRow(lines[index + 1] ?? '', columns)
      if (box && box.calories >= 100) statedTotals.push(box.calories)
      continue
    }

    let misses = 0
    for (index += 1; index < lines.length && misses < 3; index += 1) {
      const line = lines[index]
      const row = readRow(line, columns)
      if (TOTAL_ROW.test(row?.label ?? line)) {
        if (row && row.calories >= 100) statedTotals.push(row.calories)
        break
      }
      if (row) {
        items.push({ label: cleanLabel(row.label), calories: row.calories })
        misses = 0
        continue
      }
      // A long name wraps under its row: "2 paneer paratha, light" / "ghee".
      const isWrappedName = misses === 0 && items.length > 0 && /^[a-z\d][a-z\d ]*$/.test(line) && line.length <= 24
      if (isWrappedName) items[items.length - 1].label += ` ${line}`
      misses += 1
    }
  }

  return items.length > 0 || statedTotals.length > 0 ? { items, statedTotals } : null
}
