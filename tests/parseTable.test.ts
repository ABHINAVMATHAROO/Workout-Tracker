import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCalories } from '../src/diet/parseCalories.ts'
import { parseMessageDate } from '../src/diet/parseDate.ts'

// Raw OCR text in the shape real screenshots produce, misreads included ("9 g" becomes "99").
const box = 'Calories Protein\n~1,480 ~63 9\nTarget 1,500-1,700 Target 85-95 ¢\nTue, 1 Dec\n'
const rows = `[tem kcal Protein
Chai with jaggery, 2 cups 200 6g
Latte, light sugar 150 79
Zucchini fries, 8 200 39
French fry, 1 10 Og
2 paneer paratha, light 500 125g
ghee
Espresso tonic 75 0.5¢g
Roast chicken salad + 340 26 g
dressing
Tea 5 0g
`
const tail = 'Reply to Claude or hold to talk\n+ Opus 5.5 Medium 9 a)\nabout 100 kcal under your target'

test('uses the box when the Total row is misread', () => {
  const result = parseCalories(`${box}${rows}ota ¢ ,480 639\n${tail}`)
  assert.equal(result?.total, 1480)
  assert.equal(result?.rule, 'total')
})
test('uses the box when the Total row is hidden', () => {
  assert.equal(parseCalories(box + rows + tail)?.total, 1480)
})
test('uses the Total row when the box is scrolled away', () => {
  assert.equal(parseCalories(`${rows}Total J ~1,480 -~52g9g\n${tail}`)?.total, 1480)
})
test('adds the rows when no total is visible', () => {
  const result = parseCalories(rows + tail)
  assert.equal(result?.total, 1480)
  assert.equal(result?.rule, 'items')
})
test('reads calories by column and joins wrapped names', () => {
  assert.deepEqual(parseCalories(rows)?.items, [
    { label: 'Chai with jaggery, 2 cups', calories: 200 },
    { label: 'Latte, light sugar', calories: 150 },
    { label: 'Zucchini fries, 8', calories: 200 },
    { label: 'French fry, 1', calories: 10 },
    { label: '2 paneer paratha, light ghee', calories: 500 },
    { label: 'Espresso tonic', calories: 75 },
    { label: 'Roast chicken salad + dressing', calories: 340 },
    { label: 'Tea', calories: 5 },
  ])
})
test('ignores stray marks where a button covers the name', () => {
  const text = 'Item kcal Protein\nCollagen powder, 7 |, 3 36 99\nStrong beer, 500 ml 300 29'
  assert.deepEqual(parseCalories(text)?.items.map((item) => item.calories), [36, 300])
})
test('handles other column orders', () => {
  assert.equal(parseCalories('Item Protein kcal\nEggs, 2 12 g 140\nToast 4 g 120\nTotal 16 g 260')?.total, 260)
  assert.equal(parseCalories('Protein Calories\n~48 g ~1,500')?.total, 1500)
  assert.equal(parseCalories('Item kcal\nEggs, 2 140\nToast 120')?.total, 260)
})

test('finds the message date, up to today', () => {
  assert.equal(parseMessageDate('x\nThu, 24 Dec\ny', '2026-12-26'), '2026-12-24')
  assert.equal(parseMessageDate('Thursday, Dec 24', '2026-12-24'), '2026-12-24')
  assert.equal(parseMessageDate('Wed, 31 Dec', '2026-01-01'), '2025-12-31')
  assert.equal(parseMessageDate('Fri, 31 Feb', '2026-12-26'), null)
  assert.equal(parseMessageDate('Total 1,500', '2026-12-26'), null)
})
