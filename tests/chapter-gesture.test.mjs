import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WheelGesture, wheelPixels } from '../src/features/chapters/gestureModel.ts'
import { scrollProgress, voyagePosition, travelProgress, travelVelocity } from '../src/features/chapters/flightPath.ts'

test('native travel starts with the first scroll and never stalls while reading', () => {
  for (const length of [698, 768, 1150, 3200]) {
    let previous = scrollProgress(0, length, 768)
    assert.equal(previous, 0)
    for (let pixel = 1; pixel <= length; pixel++) {
      const p = scrollProgress(pixel, length, 768)
      assert.ok(p > previous && p - previous < .003)
      previous = p
    }
    assert.equal(previous, 1)
  }
  assert.equal(scrollProgress(349, 698, 768), .5)
  assert.ok(scrollProgress(1600, 3200, 768) < .15)
  assert.equal(scrollProgress(-8, 1000, 768), 0)
  assert.equal(scrollProgress(1010, 1000, 768), 1)
})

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


test('successive chapters advance at a constant heading and retrace in reverse', () => {
  for (let from = 0; from < 4; from++) {
    let prior = voyagePosition(from)
    for (let step = 1; step <= 20; step++) {
      const t = step / 20
      const next = voyagePosition(from + t)
      const reversed = voyagePosition(from + 1 - (1 - t))
      assert.ok(next.x > prior.x && next.y < prior.y && next.z > prior.z)
      for (const axis of ['x', 'y', 'z']) assert.ok(Math.abs(next[axis] - reversed[axis]) < 1e-10)
      prior = next
    }
  }
})

test('a direct trip and consecutive chapter trips share the same world positions', () => {
  const home = voyagePosition(0)
  const contact = voyagePosition(4)
  assert.deepEqual(Object.keys(contact), ['x', 'y', 'z'])
  for (let sample = 0; sample <= 32; sample++) {
    const t = sample / 32
    const current = voyagePosition(t * 4)
    for (const axis of ['x', 'y', 'z']) {
      assert.ok(Math.abs(current[axis] - (home[axis] + (contact[axis] - home[axis]) * t)) < 1e-10)
    }
  }
})

test('travel accelerates once and settles without overshoot; velocity matches displacement', () => {
  assert.equal(travelProgress(0), 0)
  assert.equal(travelProgress(1), 1)
  assert.equal(travelVelocity(0), 0)
  assert.equal(travelVelocity(1), 0)
  let previous = 0
  for (let i = 1; i < 1000; i++) {
    const t = i / 1000, p = travelProgress(t), h = 1e-6
    assert.ok(p > previous && p < 1)
    assert.ok(Math.abs((travelProgress(t + h) - travelProgress(t - h)) / (2 * h) - travelVelocity(t)) < 1e-7)
    assert.ok(travelVelocity(t) <= travelVelocity(.4) + 1e-9)
    previous = p
  }
})
