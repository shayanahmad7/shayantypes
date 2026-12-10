import test from 'node:test'
import assert from 'node:assert/strict'
import {
  accept,
  undo,
  createRun,
  defaults,
  drillKeys,
  metrics,
  passage,
  pinkyGroupSize,
} from '../src/practice.js'
import { calibrate, checkFingertip } from '../src/finger-check.js'

test('every pinky drill contains only its assigned pinky keys', () => {
  for (const hand of ['left', 'right', 'both']) {
    for (const drill of ['home', 'reach', 'full']) {
      const text = passage({ ...defaults, hand, drill }, true, 100)
      assert.equal(text.length, 100 * pinkyGroupSize)
      assert.ok([...text].every((c) => drillKeys(hand, drill).includes(c)))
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
  undo(run)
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

test('continuous typing keeps extra letters with their word', () => {
  const run = createRun('cat dog')
  for (const char of 'catxy') accept(run, char)
  assert.equal(run.entered.length, 3)
  assert.equal(run.extras.get(3), 'xy')
  undo(run)
  assert.equal(run.extras.get(3), 'x')
  for (const char of ' dog') accept(run, char)
  assert.equal(run.entered.length, 7)
  assert.equal(metrics(run, 12).correct, 7)
  assert.equal(metrics(run, 12).errors, 2)
})
test('Space advances a partial word and Backspace reopens it in one step', () => {
  const run = createRun('slow down')
  accept(run, ' ')
  assert.equal(run.attempts, 0)
  for (const char of 'sl ') accept(run, char)
  assert.deepEqual(run.entered, [true, true, null, null, true])
  assert.equal(metrics(run, 12).errors, 2)
  undo(run)
  assert.deepEqual(run.entered, [true, true])
  for (const char of 'ow down') accept(run, char)
  assert.equal(metrics(run, 12).correct, 9)
})
test('pinky flow advances after a typo, and strict practice waits', () => {
  const flow = createRun('azqa', true),
    strict = createRun('azqa', true)
  accept(flow, 'r', false)
  accept(strict, 'r', true)
  assert.equal(flow.entered.length, 1)
  assert.equal(strict.entered.length, 0)
})

test('live counters follow word edits, extras and corrections', () => {
  const run = createRun('fast steady pace')
  const check = (correct, words) => {
    assert.equal(run.correct, correct)
    assert.equal(run.completedWords, words)
    assert.equal(
      run.correct,
      run.entered.filter((value) => value === true).length,
    )
  }
  for (const char of 'fox ') accept(run, char)
  check(2, 1)
  undo(run)
  check(1, 0)
  undo(run)
  undo(run)
  check(1, 0)
  for (const char of 'astxx ') accept(run, char)
  check(5, 1)
  undo(run)
  undo(run)
  undo(run)
  check(4, 0)
  for (const char of ' steady pace') accept(run, char)
  check(16, 2)
})

test('Space is ignored throughout a pinky drill in either scoring mode', () => {
  for (const strict of [false, true]) {
    const run = createRun('azqa', true)
    for (const key of ' a zq a ') accept(run, key, strict)
    assert.equal(run.attempts, 4)
    assert.equal(run.correct, 4)
    assert.equal(run.edits.length, 4)
    assert.equal(run.completedWords, 0)
    undo(run)
    assert.equal(run.entered.length, 3)
  }
})
