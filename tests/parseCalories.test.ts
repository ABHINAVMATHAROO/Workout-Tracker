import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCalories } from '../src/diet/parseCalories.ts'

const cases: [string, string, number, string][] = [
  ['stated total beats items', 'Eggs - 140 kcal\nToast - 120 kcal\nTotal: 1,850 kcal', 1850, 'total'],
  ['adds items', 'Eggs (2) - 140 kcal\nToast - 120 kcal\nCoffee: 45 cal', 305, 'items'],
  ['consumed of target', 'Total 1,850 / 2,000 kcal', 1850, 'total'],
  ['ignores target and remaining', 'Goal: 2000 kcal\nLunch 600 kcal\nRemaining: 1400 kcal', 600, 'items'],
  ['target on the same line', 'Goal 2000 kcal, eaten 1500 kcal', 1500, 'items'],
  ['unit first', 'Calories: 450', 450, 'items'],
  ['total without unit', 'Rice 200 kcal\nTotal = 1850', 1850, 'total'],
  ['total calories with macros', 'Total calories: 1850\nTotal fat: 120 g\nTotal protein 150', 1850, 'total'],
  ['total on the next line', 'Daily total\n1 920 kcal', 1920, 'total'],
  ['last restated total wins', 'Total: 900 kcal\nadded a shake 200 kcal\nTotal: 1100 kcal', 1100, 'total'],
  ['meal totals', 'Breakfast total: 400 kcal\nLunch total: 700 kcal', 1100, 'meal-totals'],
  ['meal with nested items', 'Breakfast: 450 kcal\n- eggs 150 kcal\n- toast 300 kcal\nLunch: 600 kcal', 1050, 'items'],
  ['meal with items in brackets', 'Lunch: 600 kcal (rice 250 kcal, dal 350 kcal)', 600, 'items'],
  ['range', 'Pasta 500-600 kcal', 550, 'items'],
  ['numbered list is not a range', 'Item 2 - 140 kcal', 140, 'items'],
  ['sum on one line', 'Eggs 140 + toast 120 = 260 kcal', 260, 'items'],
  ['OCR slips', 'Total: 1,85O kcai', 1850, 'total'],
  ['ignores grams and times', 'Chicken 200 g 330 kcal 12:45\nCurd 100g - 98 kcal', 428, 'items'],
  ['per 100 g info', 'Oats 389 kcal per 100g\nOats bowl 210 kcal', 210, 'items'],
]

cases.forEach(([name, text, total, rule]) => {
  test(name, () => {
    const result = parseCalories(text)
    assert.equal(result?.total, total)
    assert.equal(result?.rule, rule)
  })
})

test('returns null when there are no calories', () => {
  assert.equal(parseCalories('See you at 7:30\nBring 2 bags'), null)
  assert.equal(parseCalories(''), null)
})

test('keeps the whole label when it contains commas', () => {
  assert.deepEqual(parseCalories('Lunch: Dal, rice, salad - 610 kcal')?.items, [
    { label: 'Lunch Dal rice salad', calories: 610 },
  ])
})
