import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WheelGesture, wheelPixels } from '../src/features/chapters/gestureModel.ts'

test('normalizes pixel, line, and page deltas', () => {
  assert.equal(wheelPixels(2, 0, 650), 2)
  assert.equal(wheelPixels(-3, 1, 650), -48)
  assert.equal(wheelPixels(1, 2, 650), 650)
})

test('a large wheel burst advances once, including its late inertia', () => {
  const gesture = new WheelGesture()
  assert.equal(gesture.feed(2200, 0, 0, false, false), 'advance')
  const tail = [150, 100, 75, 55, 40, 22, 18, 10, 6, 4, 2, 1]
  tail.forEach((delta, index) => {
    assert.equal(gesture.feed(delta, 0, (index + 1) * 110, false, index < 7), 'consume')
  })
  assert.equal(gesture.feed(860, 0, 1650, false, false), 'advance')
})

test('direction reversal resets a candidate and preserves a consumed gesture', () => {
  const gesture = new WheelGesture()
  assert.equal(gesture.feed(32, 0, 0, false, false), 'consume')
  assert.equal(gesture.feed(-20, 0, 20, false, false), 'consume')
  assert.equal(gesture.feed(-24, 0, 40, false, false), 'advance')
  assert.equal(gesture.feed(400, 0, 110, false, false), 'consume')
  assert.equal(gesture.feed(400, 0, 400, false, false), 'advance')
})

test('a gesture that reads to a long chapter boundary cannot advance', () => {
  const gesture = new WheelGesture()
  assert.equal(gesture.feed(150, 0, 0, true, false), 'read')
  assert.equal(gesture.feed(1800, 0, 130, false, false), 'consume')
  assert.equal(gesture.feed(100, 0, 270, false, false), 'consume')
  assert.equal(gesture.feed(450, 0, 550, false, false), 'advance')
})

test('input during an explicit transition remains consumed after settling', () => {
  const gesture = new WheelGesture()
  assert.equal(gesture.feed(150, 0, 0, false, true), 'consume')
  assert.equal(gesture.feed(80, 0, 145, false, false), 'consume')
  assert.equal(gesture.feed(160, 0, 430, false, false), 'advance')
})
