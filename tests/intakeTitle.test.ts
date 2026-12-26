import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getIntakeTitle } from '../src/diet/intakeTitle.ts'

test('titles change at each boundary', () => {
  const titles = [1190, 1200, 1790, 1800, 2600, 2610, 3000, 3010].map(getIntakeTitle)
  assert.deepEqual(titles, [
    'Running low', 'Light day', 'Light day', 'Balanced day', 'Balanced day', 'Big day', 'Big day', 'Feast day',
  ])
})
