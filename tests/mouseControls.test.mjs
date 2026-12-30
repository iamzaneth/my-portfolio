import assert from 'node:assert/strict'
import test from 'node:test'
import { installMouseControls } from '../src/features/cursor/mouseControls.ts'

function mouse(target, type, button, timeStamp, detail = 1, clientX = 0, clientY = 0) {
  const event = new Event(type, { cancelable: true })
  Object.assign(event, { button, detail, pointerType: 'mouse', pointerId: 1, clientX, clientY })
  Object.defineProperty(event, 'timeStamp', { value: timeStamp })
  return target.dispatchEvent(event)
}

test('the right and middle buttons reach the paw listener but cancel browser actions', () => {
  const target = new EventTarget()
  const dispose = installMouseControls(target)
  const buttons = []
  target.addEventListener('pointerdown', event => buttons.push(event.button), { capture: true })
  for (const button of [2, 1]) {
    for (const event of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'auxclick']) {
      assert.equal(mouse(target, event, button, 0), false)
    }
  }
  assert.deepEqual(buttons, [2, 1])
  assert.equal(mouse(target, 'contextmenu', 2, 0), false)
  assert.equal(mouse(target, 'wheel', 0, 0), true)
  dispose()
  assert.equal(mouse(target, 'contextmenu', 2, 0), true)
})

test('the card gets one release per short press with any mouse button', () => {
  const target = new EventTarget()
  const dispose = installMouseControls(target)
  const releases = []
  target.addEventListener('pointerup', event => releases.push(event.button))
  for (const button of [0, 1, 2]) {
    mouse(target, 'pointerdown', button, 0)
    mouse(target, 'pointerup', button, 75)
    mouse(target, 'pointerdown', button, 100)
    mouse(target, 'pointerup', button, 700)
    mouse(target, 'pointerdown', button, 800)
    mouse(target, 'dragstart', button, 820)
    mouse(target, 'pointerup', button, 850)
  }
  assert.deepEqual(releases, [0, 1, 2])
  dispose()
})

test('holding or dragging cannot activate a control, but keyboard and short clicks still can', () => {
  const target = new EventTarget()
  const dispose = installMouseControls(target)
  mouse(target, 'pointerdown', 0, 0)
  assert.equal(mouse(target, 'pointerup', 0, 650), false)
  assert.equal(mouse(target, 'click', 0, 650), false)
  assert.equal(mouse(target, 'click', 0, 700, 0), true)
  mouse(target, 'pointerdown', 0, 800)
  assert.equal(mouse(target, 'dragstart', 0, 810), false)
  mouse(target, 'pointerup', 0, 820)
  assert.equal(mouse(target, 'click', 0, 820), false)
  mouse(target, 'pointerdown', 0, 900)
  assert.equal(mouse(target, 'pointerup', 0, 1000), true)
  assert.equal(mouse(target, 'click', 0, 1000), true)
  dispose()
})

test('dragging cancels a press even if the browser skips the last pointermove', () => {
  const target = new EventTarget()
  const dispose = installMouseControls(target)
  const releases = []
  target.addEventListener('pointerup', event => releases.push(event.button))
  for (const button of [0, 1, 2]) {
    mouse(target, 'pointerdown', button, 0)
    mouse(target, 'pointerup', button, 75, 1, 6, 6)
    if (button === 0) assert.equal(mouse(target, 'click', button, 75), false)

    // Returning to the original spot must not undo an earlier drag.
    mouse(target, 'pointerdown', button, 100)
    mouse(target, 'pointermove', -1, 140, 1, 0, 9)
    mouse(target, 'pointerup', button, 170)

    // A small amount of jitter is still a click.
    mouse(target, 'pointerdown', button, 200)
    mouse(target, 'pointerup', button, 240, 1, 4, 5)
  }
  assert.deepEqual(releases, [0, 1, 2])
  dispose()
})
