import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calculateDietStreak } from '../src/diet/dietStreak.ts'

const log = { '2026-02-27': 1900, '2026-02-28': 2000, '2026-03-01': 1500 }

test('counts consecutive days across a month end; at target counts', () => {
  assert.deepEqual(calculateDietStreak(log, 2000, '2026-03-01'), { current: 3, best: 3 })
})
test('today not logged yet keeps the streak', () => {
  assert.deepEqual(calculateDietStreak(log, 2000, '2026-03-02'), { current: 3, best: 3 })
})
test('a missed day ends the streak', () => {
  assert.deepEqual(calculateDietStreak(log, 2000, '2026-03-03'), { current: 0, best: 3 })
})
test('going over today ends the streak', () => {
  assert.deepEqual(calculateDietStreak({ ...log, '2026-03-02': 2500 }, 2000, '2026-03-02'), { current: 0, best: 3 })
})
test('no target means no streak', () => {
  assert.deepEqual(calculateDietStreak(log, null, '2026-03-01'), { current: 0, best: 0 })
})
