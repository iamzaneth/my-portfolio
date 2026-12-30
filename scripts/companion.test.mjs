import assert from 'node:assert/strict'
import test from 'node:test'
import { installMouseControls } from '../src/mouseControls.ts'
import { Companion } from '../src/features/companion/motion.ts'
import { exitTarget, PointerTracker } from '../src/features/companion/pursuit.ts'
import { createRig, poseOrbit } from '../src/features/companion/rig.ts'

function simulation(hz, start, width = 1440, height = 900) {
  const tracker = new PointerTracker()
  const scale = width < 768 ? .9 : 1.1
  const cat = tracker.start(start, scale, width, height)
  const dt = 1 / hz
  function follow(spot, seconds) {
    for (let i = 0; i < Math.round(seconds * hz); i++) {
      const goal = tracker.follow(cat, spot, dt, width, height)
      cat.step(dt, goal, scale)
    }
  }
  follow(start, 2)
  return { cat, follow }
}

for (const hz of [30, 60, 120]) {
  test(`creeping past the nose never pushes the cat backwards at ${hz} Hz`, () => {
    const { cat, follow } = simulation(hz, { x: 800, y: 450 })
    const { x, y } = cat
    for (let offset = 65; offset >= -65; offset--) {
      // A real slow mouse moves in single pixels, with pauses between events.
      follow({ x: x + offset, y }, .2)
      assert.ok(Math.hypot(cat.x - x, cat.y - y) < 1)
      assert.equal(cat.sleep, 0)
      if (offset === 0) assert.ok(Math.abs(cat.yaw) < .05)
    }
    // A nearby pass turns the shoulders only partway towards the light.
    assert.ok(cat.yaw < -.18 && cat.yaw > -.55)
    follow({ x: x - 180, y }, .5)
    assert.ok(cat.x < x - 30)
  })

  test(`a slow pass carries the cat sideways without a kick or a fixed stare at ${hz} Hz`, () => {
    const { cat, follow } = simulation(hz, { x: 800, y: 450 })
    const { x, y } = cat
    let spot = { x: x + 55, y: y - 20 }
    follow(spot, 1)
    for (let i = 1; i <= hz; i++) {
      spot = { x: x + 55, y: y - 20 + 40 * i / hz }
      follow(spot, 1 / hz)
      assert.equal(cat.swim.gather, 0)
      assert.equal(cat.swim.kick, 0)
    }
    const stop = cat.y
    assert.ok(stop > y + 3 && stop < y + 15)
    assert.ok(cat.focus < .3)
    follow(spot, .18)
    assert.ok(cat.y > stop + 1 && cat.vy > 0)
    follow(spot, 1)
    assert.ok(cat.speed < 1 && cat.focus > .6)
  })

  test(`only a distant target prompts a tuck, push and glide at ${hz} Hz`, () => {
    const { cat, follow } = simulation(hz, { x: 650, y: 450 })
    const { x, y } = cat
    follow({ x: x + 148, y }, .15)
    assert.equal(cat.swim.gather, 0)
    assert.equal(cat.swim.kick, 0)
    follow({ x: x + 148, y }, 2)
    const before = cat.x
    const far = { x: before + 480, y }
    follow(far, 4 / 30)
    assert.ok(cat.swim.gather > .5 && cat.swim.gather < .85)
    assert.equal(cat.swim.kick, 0)
    follow(far, 2 / 30)
    assert.ok(cat.swim.gather > .9 && cat.x - before < 2)
    assert.ok(cat.swim.paws.every(paw => Math.abs(paw.z) < 8))
    follow(far, 2 / 30)
    assert.ok(cat.swim.kick > .9 && cat.vx > 160)
    follow(far, 2 / 30)
    assert.ok(cat.swim.glide > .95 && cat.vx > 550)
    // The paws should still be stretched when the cat has nearly stopped.
    for (let i = 0; i < 2 * hz / 3; i++) {
      follow(far, 1 / hz)
      assert.ok(cat.swim.paws.every((paw, i) => i % 2 ? paw.z > 33 : paw.z < -28))
    }
    assert.ok(cat.speed < 40 && cat.yaw > .9)
    assert.ok(far.x - cat.x > 64 * cat.baseScale)
    for (let i = 0; i < 2 * hz; i++) {
      follow(far, 1 / hz)
      assert.equal(cat.swim.gather, 0)
      assert.equal(cat.swim.kick, 0)
    }
    assert.ok(cat.swim.glide < .35)
  })

  test(`the shoulders lean into a reversal before the hips at ${hz} Hz`, () => {
    const { cat, follow } = simulation(hz, { x: 300, y: 450 })
    const left = { x: 150, y: 450 }
    follow({ x: 1300, y: 450 }, .46)
    // The cat now coasts briefly before rolling its shoulders into the arc.
    follow(left, 8 / 30)
    cat.spine.pose(cat)
    const { chest, pelvis, waist, shoulders, hips } = cat.spine
    // Compare the local forward and side axes, then the bow at the waist.
    assert.ok(pelvis[8] - chest[8] > .35)
    const upDot = chest[4]*pelvis[4] + chest[5]*pelvis[5] + chest[6]*pelvis[6]
    assert.ok(upDot < Math.cos(.3))
    assert.ok(waist[0] - (shoulders[0] + hips[0]) / 2 > 3)
    follow(left, 2)
    cat.spine.pose(cat)
    assert.ok(Math.abs(pelvis[8] - chest[8]) < .1)
    assert.ok(Math.abs(chest[1] - pelvis[1]) < .12)
  })

  test(`reversing direction preserves momentum and settles at ${hz} Hz`, () => {
    const home = { x: 300, y: 450 }
    const { cat, follow } = simulation(hz, home)
    follow({ x: 1300, y: 450 }, .4)
    const before = cat.x, line = cat.y
    follow(home, .1)
    assert.ok(cat.x > before + 55 && cat.vx > 450 && cat.yaw > 1)
    assert.ok(Math.abs(cat.y - line) < 12)
    for (let i = 0; i < hz / 5; i++) {
      follow(home, 1 / hz)
      assert.ok(cat.speed > 350)
    }
    assert.ok(Math.abs(cat.y - line) > 60 && cat.vx < 0)
    assert.ok(Math.hypot(cat.spine.swingX,cat.spine.swingY) > .4)
    follow(home, .2)
    assert.ok(cat.vx < 0 && cat.yaw < 0)
    follow(home, 2)
    assert.ok(Math.hypot(cat.spine.swingX,cat.spine.swingY) < .01)
    const gap = Math.hypot(cat.x - home.x, cat.y - home.y)
    assert.ok(gap > 50 && gap < 80 && cat.speed < 4)
  })

  test(`a faster entry makes a wider, slower turn with more follow-through at ${hz} Hz`, () => {
    function turn(speed) {
      const tracker = new PointerTracker()
      const cat = new Companion()
      cat.x = 1300
      cat.y = 680
      cat.vx = cat.speed = speed
      cat.yaw = 1.2
      let width = 0, duration = 0, trailing = 0
      for (let i = 0; i < 2 * hz; i++) {
        const goal = tracker.follow(cat, { x: 500, y: 680 }, 1/hz, 2600, 1600)
        cat.step(1/hz, goal, 1)
        if (goal.arc) duration = (i+1)/hz
        width = Math.max(width, cat.y - 680)
        if (i+1 === Math.round((duration+.2)*hz)) {
          trailing = Math.hypot(cat.spine.swingX, cat.spine.swingY)
        }
      }
      assert.ok(Math.hypot(cat.spine.swingX, cat.spine.swingY) < .01)
      return { width, duration, trailing }
    }
    const slow = turn(400), medium = turn(800), fast = turn(1200)
    assert.ok(slow.width < medium.width && medium.width < fast.width)
    assert.ok(fast.width > 160 && fast.duration > slow.duration && fast.duration >= .5)
    assert.ok(fast.trailing > .2 && fast.trailing > slow.trailing)
  })

  test(`a swat reaches the light, then recoils at ${hz} Hz`, () => {
    const spot = { x: 850, y: 450 }
    const { cat, follow } = simulation(hz, spot)
    cat.play('pounce', spot)
    follow(spot, .14)
    assert.ok(cat.vx > 0)
    follow(spot, .18)
    assert.deepEqual(cat.impact, spot)
    assert.ok(cat.vx < 0)
    follow(spot, .3)
    assert.equal(cat.impact, undefined)
  })
}

test('the rendered eyes turn left, forward, right, up and down at close range', () => {
  const { cat, follow } = simulation(60, { x: 800, y: 450 })
  const rig = createRig()
  function look(dx, dy) {
    follow({ x: cat.x + dx, y: cat.y + dy }, .8)
    // Average both iris normals to remove the fixed outward angle of each eye.
    const axis = [0, 0, 0]
    poseOrbit(cat, 0, 0, (matrix, color) => {
      if (color !== 0xffc442) return
      for (let i = 0; i < 3; i++) axis[i] += matrix[8+i]
    }, rig)
    return axis.map(value => value / Math.hypot(...axis))
  }
  assert.ok(look(-52, -16)[0] < -.3)
  assert.ok(look(0, -16)[2] > .96)
  assert.ok(look(52, -16)[0] > .3)
  assert.ok(look(0, -52)[1] > .25)
  assert.ok(look(0, 40)[1] < -.35)
})

test('a direct reversal curves away from the nearest viewport edge', () => {
  for (const y of [90, 710]) {
    const tracker = new PointerTracker()
    const cat = new Companion()
    cat.x = 600
    cat.y = y
    cat.vx = cat.speed = 900
    for (let i = 0; i < 24; i++) {
      const goal = tracker.follow(cat, { x: 150, y }, 1/60, 1200, 800)
      cat.step(1/60, goal, 1)
    }
    assert.ok(cat.vx < 0)
    assert.ok(Math.abs(cat.y - 400) < Math.abs(y - 400) - 60)
  }
})

test('a stationary pointer by the edge leaves room to hover, sleep and exit', () => {
  const spot = { x: 61, y: 410 }
  const { cat, follow } = simulation(60, spot, 390, 844)
  follow(spot, 7)
  assert.ok(Math.hypot(cat.x - spot.x, cat.y - spot.y) > 45)
  assert.equal(cat.sleep, 1)
  for (let i = 0; i < 90; i++) cat.step(1/60, exitTarget(cat, spot, 390, 844, 252), .9)
  assert.ok(cat.x < -126)
})

test('an escaping pointer never interrupts the glide with a trick', () => {
  const { cat, follow } = simulation(60, { x: 300, y: 450 }, 2800)
  for (let i = 1; i <= 55; i++) {
    follow({ x: 300 + 40 * i, y: 450 }, 1 / 60)
    assert.equal(cat.action, null)
  }
  assert.ok(cat.vx > 900)
})

test('gentle strokes and a quick shake both leave the cat upright', () => {
  for (const [span, interval, action] of [[21, 250, 'purr'], [64, 115, 'wobble']]) {
    const cat = new Companion()
    for (let i = 0; i < 8; i++) cat.stroke((i % 2) * span, i * interval)
    assert.equal(cat.action, action)
    const rig = createRig()
    for (let i = 0; i < 180; i++) {
      cat.step(1 / 60, { x: 0, y: 0, yaw: 0, pitch: 0 }, 1)
      poseOrbit(cat, 0, 0, () => {}, rig)
      assert.ok(cat.spine.chest[5] > .75 && cat.spine.pelvis[5] > .75)
    }
    assert.equal(cat.action, null)
  }
})

test('normal blinks are brief and just over three seconds apart', () => {
  const cat = new Companion()
  const blinks = []
  let closed = false
  for (let i = 0; i < 700; i++) {
    cat.time = i / 100
    if (!closed && cat.blink < .4) blinks.push(cat.time)
    closed = cat.blink < .4
    if (closed) assert.ok(cat.time - blinks.at(-1) < .15)
  }
  assert.equal(blinks.length, 2)
  assert.ok(blinks[1] - blinks[0] > 3 && blinks[1] - blinks[0] < 3.5)
})

function mouse(target, type, button, timeStamp, detail = 1) {
  const event = new Event(type, { cancelable: true })
  Object.assign(event, { button, detail, pointerType: 'mouse' })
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
