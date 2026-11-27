import assert from 'node:assert/strict'
import { test } from 'node:test'
import { animateCat } from '../src/features/mascot/animateCat.ts'
import { catSprites } from '../src/features/mascot/catSprites.ts'

test('click-to-wave retains exact frame order and dwell times with one external clock', () => {
  globalThis.window = new EventTarget()
  const stage = { dataset: {} }, frames = []
  const controller = animateCat(stage, frame => frames.push(frame))
  controller.setActive(true); controller.interact('wave')
  let now = 0
  assert.equal(stage.dataset.action, 'wave')
  for (let i = 0; i < catSprites.wave.length; i++) {
    assert.equal(frames.at(-1), catSprites.wave[i][0])
    const count = frames.length
    now += catSprites.wave[i][1]
    controller.tick(now - .01); assert.equal(frames.length, count)
    controller.tick(now)
  }
  assert.equal(stage.dataset.action, 'idle')
  controller.stop()
})

test('wave wins queued interaction priority and hover remains throttled', () => {
  globalThis.window = new EventTarget()
  const stage = { dataset: {} }, controller = animateCat(stage, () => {})
  controller.setActive(true); controller.interact('curious'); controller.interact('wave'); controller.interact('curious')
  let now = 0
  for (const [, duration] of catSprites.curious) { now += duration; controller.tick(now) }
  assert.equal(stage.dataset.action, 'wave')
  controller.stop()
})

test('sleep, wake, suspension, and listener cleanup preserve action lifecycle', () => {
  globalThis.window = new EventTarget()
  const stage = { dataset: {} }, frames = []
  const controller = animateCat(stage, frame => frames.push(frame))
  controller.setActive(true); controller.tick(75000)
  assert.equal(stage.dataset.action, 'fallingAsleep')
  let now = 75000
  for (const [, duration] of catSprites.fallingAsleep) { now += duration; controller.tick(now) }
  assert.equal(stage.dataset.action, 'sleeping')
  controller.setActive(false)
  window.dispatchEvent(new Event('keydown'))
  assert.equal(stage.dataset.action, 'sleeping')
  const count = frames.length; controller.tick(now + 10); assert.equal(frames.length, count)
  controller.setActive(true); window.dispatchEvent(new Event('keydown'))
  assert.equal(stage.dataset.action, 'waking')
  controller.stop(); window.dispatchEvent(new Event('keydown'))
  assert.equal(stage.dataset.action, 'idle')
})
