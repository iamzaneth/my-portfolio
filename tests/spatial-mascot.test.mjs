import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCatDrift, applyLocalThrust, orientationAngles, projectedCatPosition, spatialBounds } from '../src/features/mascot/createCatDrift.ts'
import { quaternion, rotateVector, slerp } from '../src/features/mascot/spatialMath.ts'
import { createCatModel, createCatRig, proportions, vertexStride } from '../assets/source/mascot/character.ts'
import { catPoses, catPalette, catSprites } from '../src/features/mascot/catSprites.ts'
import { poses, clips } from '../assets/source/mascot/poses.mjs'
import { locomotionPoses } from '../src/features/mascot/catLocomotion.ts'

const close = (a, b, tolerance = 1e-8) => assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b}`)
const axes = ['x', 'y', 'z']

test('fixed-step spatial coasting agrees at 30, 60 and 144 Hz', () => {
  const states = [30, 60, 144].map(hz => {
    const drift = createCatDrift()
    for (let i = 0; i < hz * 90; i++) drift.advance(1 / hz)
    close(drift.elapsed, 90)
    return drift.state
  })
  for (const other of states.slice(1)) for (const key of ['position', 'velocity', 'orientation', 'angularVelocity']) {
    for (const axis of Object.keys(states[0][key])) close(other[key][axis], states[0][key][axis])
  }
})

test('long coasting and repeated thrust remain bounded with normalized orientation', () => {
  for (const seed of [0x7a9e14, 7, 3939]) {
    const drift = createCatDrift(seed)
    const range = { x: 0, y: 0, z: 0 }
    for (let i = 0; i < 120 * 600; i++) {
      const state = drift.advance(1 / 120, i % 2400 > 2350 ? 1 : 0)
      for (const axis of axes) {
        assert.ok(Math.abs(state.position[axis]) < spatialBounds[axis] * 1.12, `position ${axis}`)
        assert.ok(Math.abs(state.velocity[axis]) <= .0111)
        assert.ok(Math.abs(state.angularVelocity[axis]) <= .0451)
        range[axis] = Math.max(range[axis], Math.abs(orientationAngles(state.orientation)[axis]))
      }
      close(Math.hypot(...Object.values(state.orientation)), 1)
    }
    assert.ok(range.y > .6, 'yaw must actually reveal a three-quarter view')
    assert.ok(range.x < .55 && range.y < 1.25 && range.z < .65, JSON.stringify(range))
  }
})

test('suspension gaps never accumulate into a simulation jump', () => {
  const drift = createCatDrift()
  drift.advance(1 / 60)
  const before = structuredClone(drift.state)
  for (const gap of [30, 300, Infinity, NaN, -1]) drift.advance(gap)
  assert.deepEqual(drift.state, before)
  drift.advance(1 / 60)
  assert.ok(Math.abs(drift.state.position.x - before.position.x) < .0002)
})

test('local pack thrust rotates into world translation and applies mounting torque', () => {
  const front = createCatDrift().state, turned = createCatDrift().state
  front.orientation = quaternion(); turned.orientation = quaternion(0, Math.PI / 2, 0)
  front.velocity = { x: 0, y: 0, z: 0 }; turned.velocity = { x: 0, y: 0, z: 0 }
  front.angularVelocity = { x: 0, y: 0, z: 0 }; turned.angularVelocity = { x: 0, y: 0, z: 0 }
  applyLocalThrust(front, 1, .2); applyLocalThrust(turned, 1, .2)
  close(front.velocity.x, 0); assert.ok(front.velocity.z > 0 && front.velocity.y < 0)
  close(turned.velocity.x, front.velocity.z); close(turned.velocity.z, 0)
  close(turned.velocity.y, front.velocity.y)
  assert.ok(Math.abs(front.angularVelocity.x) > 0 && Math.abs(front.angularVelocity.z) > 0)
})

test('quaternion interpolation follows the shortest arc, including equivalent signs', () => {
  const a = quaternion(.2, -.6, .1), b = quaternion(-.2, .8, -.1), out = quaternion()
  const negative = { x: -a.x, y: -a.y, z: -a.z, w: -a.w }
  slerp(a, negative, .5, out)
  for (const axis of Object.keys(a)) close(out[axis], a[axis])
  for (let t = 0; t <= 1; t += .05) { slerp(a, b, t, out); close(Math.hypot(...Object.values(out)), 1) }
  const vector = rotateVector(quaternion(0, Math.PI / 2, 0), { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 0 })
  close(vector.x, 1); close(vector.z, 0)
})

test('perspective depth changes apparent size and projected placement coherently', () => {
  const far = projectedCatPosition({ x: .05, y: -.04, z: -.08 }, 500, 480)
  const near = projectedCatPosition({ x: .05, y: -.04, z: .08 }, 500, 480)
  assert.ok(near.scale > far.scale && near.x > far.x && near.y < far.y)
  close(near.x / near.scale, far.x / far.scale)
})

test('every clip retains the source frame order and exact production dwell times', () => {
  assert.equal(Object.keys(catSprites).length, 14)
  for (const [name, sequence] of Object.entries(clips)) {
    assert.deepEqual(catSprites[name], sequence.map(([pose, duration]) => [Object.keys(poses).indexOf(pose), duration]))
  }
})

test('all poses preserve fixed limb lengths, joint attachment and finite mesh data', () => {
  const rig = createCatRig(), model = createCatModel(catPalette)
  assert.equal(model.length % (vertexStride * 3), 0)
  assert.ok(model.every(Number.isFinite))
  const distance = (a, b) => Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14])
  for (const pose of [...catPoses, ...Object.values(locomotionPoses)]) {
    rig.update(pose)
    assert.ok(rig.buffer.every(Number.isFinite))
    for (let side = 0; side < 2; side++) {
      const arm = 2 + side * 3, leg = 8 + side * 3
      close(distance(rig.bones[arm], rig.bones[arm + 1]), proportions.upperArm, 1e-5)
      close(distance(rig.bones[arm + 1], rig.bones[arm + 2]), proportions.forearm, 1e-5)
      close(distance(rig.bones[leg], rig.bones[leg + 1]), proportions.thigh, 1e-5)
      close(distance(rig.bones[leg + 1], rig.bones[leg + 2]), proportions.shin, 1e-5)
      const shoulder = rig.bones[arm]
      const anchor = [(side ? 1 : -1) * proportions.shoulder[0], proportions.shoulder[1], 0]
      for (let axis = 0; axis < 3; axis++) close(shoulder[12 + axis], rig.bones[0][12 + axis] + anchor.reduce((sum, value, i) => sum + value * rig.bones[0][i * 4 + axis], 0), 1e-5)
    }
  }
})


test('shoulder, hip, collar and pack attachments remain inside adjoining volumes', () => {
  const [rx, ry, rz] = proportions.torso
  const inBody = ([x, y, z]) => (x / rx) ** 2 + ((y + 10) / ry) ** 2 + (z / rz) ** 2 < 1
  assert.ok(inBody(proportions.shoulder))
  assert.ok(inBody(proportions.hip))
  assert.ok(15 - proportions.helmet[1] < .4 + 1, 'collar meets helmet')
  assert.ok(-11.2 + 4.9 > -rz, 'pack overlaps the rear mount')
})

test('pink pad vertices sit on both glove palms', () => {
  const model = createCatModel(catPalette)
  const padBase = [1, 3, 5].map(index => Math.fround(parseInt(catPalette.padBase.slice(index, index + 2), 16) / 255))
  const padCounts = new Map([[4, 0], [7, 0]])

  for (let offset = 0; offset < model.length; offset += vertexStride) {
    const bone = model[offset + 15]
    if (!padCounts.has(bone) || !padBase.every((channel, index) => model[offset + 9 + index] === channel)) continue
    const [x, y, z] = model.subarray(offset, offset + 3)
    assert.ok(z > 0, 'pads belong on the palm side of the glove')
    close((x / 4.2) ** 2 + ((y + 2.7) / 3.2) ** 2 + (z / 3.1) ** 2, 1, 1e-6)
    padCounts.set(bone, padCounts.get(bone) + 1)
  }

  assert.ok(padCounts.get(4) > 0)
  assert.equal(padCounts.get(4), padCounts.get(7))
})
