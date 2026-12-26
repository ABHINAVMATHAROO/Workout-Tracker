import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getNetCalories, isDeficit } from '../src/diet/netCalories.ts'

test('net calories', () => {
  assert.equal(getNetCalories(1800, false), 1800)
  assert.equal(getNetCalories(1800, true), 1400)
  assert.equal(getNetCalories(undefined, true), undefined)
  assert.equal(getNetCalories(undefined, false), undefined)
  assert.equal(getNetCalories(300, true), 0)
})

test('a deficit needs a fully logged day', () => {
  assert.equal(isDeficit(999, false, 1500), false)
  assert.equal(isDeficit(999, true, 1500), false)
  assert.equal(isDeficit(1000, false, 1500), true)
  // The floor applies to what was eaten, not to the net after a workout.
  assert.equal(isDeficit(1200, true, 1500), true)
  assert.equal(isDeficit(1850, true, 1500), true)
  assert.equal(isDeficit(1850, false, 1500), false)
  assert.equal(isDeficit(undefined, true, 1500), false)
})
