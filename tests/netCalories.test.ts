import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getNetCalories } from '../src/diet/netCalories.ts'

test('net calories', () => {
  assert.equal(getNetCalories(1800, false), 1800)
  assert.equal(getNetCalories(1800, true), 1400)
  assert.equal(getNetCalories(undefined, true), undefined)
  assert.equal(getNetCalories(undefined, false), undefined)
  assert.equal(getNetCalories(300, true), 0)
})
