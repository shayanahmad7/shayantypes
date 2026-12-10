import test from 'node:test'
import assert from 'node:assert/strict'
import {
  accept,
  createRun,
  defaults,
  drillKeys,
  metrics,
  passage,
} from '../src/practice.js'
import { calibrate, checkFingertip } from '../src/finger-check.js'

test('every pinky drill contains only its assigned characters and spaces', () => {
  for (const hand of ['left', 'right', 'both']) {
    for (const drill of ['home', 'reach', 'full']) {
      const text = passage({ ...defaults, hand, drill }, true, 100)
      assert.equal(text.split(' ').length, 100)
      assert.ok(
        [...text].every((c) => c === ' ' || drillKeys(hand, drill).includes(c)),
      )
    }
  }
})
test('a rejected finger or character leaves the pinky target in place', () => {
  const run = createRun('az')
  assert.equal(accept(run, 's', true), false)
  assert.equal(accept(run, 'a', true, 'Use your pinky'), false)
  assert.equal(run.entered.length, 0)
  assert.equal(accept(run, 'a', true), true)
  assert.equal(accept(run, 'z', true), true)
  assert.deepEqual(metrics(run, 12), {
    wpm: 2,
    accuracy: 50,
    errors: 2,
    correct: 2,
  })
})
test('correcting a typo changes net speed and preserves attempt accuracy', () => {
  const run = createRun('apple')
  accept(run, 'x', false)
  run.entered.pop()
  for (const char of 'apple') accept(run, char, false)
  assert.deepEqual(metrics(run, 2), {
    wpm: 30,
    accuracy: 83,
    errors: 1,
    correct: 5,
  })
})
test('camera calibration rejects overlapping or crossed key positions', () => {
  assert.equal(
    calibrate([
      [0, 0],
      [0, 0],
      [0.3, 0.6],
      [0.8, 0.7],
    ]),
    null,
  )
  assert.equal(
    calibrate([
      [0, 0],
      [0.1, 0.7],
      [0, 0.5],
      [0.8, 0],
    ]),
    null,
  )
})
// Project a keyboard into an oblique camera view, then check the inverse mapping.
const project = (x, y) => {
  const w = 1 + 0.015 * x + 0.035 * y
  return {
    x: (0.12 + 0.08 * x + 0.012 * y) / w,
    y: (0.14 + 0.005 * x + 0.14 * y) / w,
  }
}
const refs = [
  [0, 0],
  [9, 0],
  [1.25, 3],
  [10.25, 3],
].map(([x, y]) => Object.values(project(x, y)))
const matrix = calibrate(refs)
const hand = () => Array.from({ length: 21 }, () => project(5, 0))
test('camera check rejects missing, ambiguous, faraway and non-pinky fingertips', () => {
  assert.ok(matrix)
  const h = hand()
  assert.match(checkFingertip(matrix, [], 'a'), /view/)
  assert.match(checkFingertip(matrix, [h], 'a'), /unclear/)
  h[8] = project(0.75, 2)
  assert.match(checkFingertip(matrix, [h], 'a'), /Use your pinky/)
  h[20] = project(0.85, 2)
  assert.match(checkFingertip(matrix, [h], 'a'), /unclear/)
})
test('camera check accepts a distinct pinky at a calibrated target', () => {
  const h = hand()
  h[20] = project(0.79, 2.1)
  assert.equal(checkFingertip(matrix, [h], 'a'), '')
  assert.notEqual(checkFingertip(matrix, [h], 'p'), '')
})
