import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blendCatPose, createCatLocomotion, createCatPoseMixer, createLivePose, jointLimits } from '../src/features/mascot/catLocomotion.ts'
import { applyLocalThrust, createCatDrift } from '../src/features/mascot/createCatDrift.ts'
import { quaternion } from '../src/features/mascot/spatialMath.ts'
import { createCatRig, boneCount } from '../assets/source/mascot/character.ts'
import { clips, poses } from '../assets/source/mascot/poses.mjs'

const close = (a, b, epsilon = 1e-7) => assert.ok(Math.abs(a - b) < epsilon, `${a} differs from ${b}`)
const angleDistance = (a, b) => Math.abs(((a - b + 540) % 360) - 180)
const joints = ['left', 'right', 'leftLeg', 'rightLeg']

test('locomotion sampling agrees at 30, 60 and 144 Hz across several varied maneuvers', () => {
  const samples = [30, 60, 144].map(hz => {
    const motion = createCatLocomotion()
    for (let i = 0; i < hz * 180; i++) motion.advance(1 / hz)
    return { phase: motion.phase, pose: motion.pose }
  })
  for (const next of samples.slice(1)) {
    assert.equal(next.phase, samples[0].phase)
    for (const joint of joints) for (const key of Object.keys(next.pose[joint])) close(next.pose[joint][key], samples[0].pose[joint][key])
    for (const key of ['body', 'head', 'gaze']) next.pose[key].forEach((v, i) => close(v, samples[0].pose[key][i]))
  }
})

test('several minutes of motion respect every joint limit, remain continuous and include calm glides', () => {
  const motion = createCatLocomotion(3939), phases = new Set(), rests = []
  let previous = structuredClone(motion.advance(0)), previousPhase = motion.phase, thrustTime = 0, asymmetric = 0
  for (let i = 0; i < 30 * 240; i++) {
    const pose = motion.advance(1 / 30)
    phases.add(motion.phase)
    if (motion.phase !== previousPhase && motion.phase === 'relaxedFloat') rests.push(i)
    previousPhase = motion.phase
    if (pose.jet > .01) { thrustTime += 1 / 30; assert.equal(motion.phase, 'swimStroke') }
    if (Math.abs(pose.left.swing - pose.right.swing) > 10) asymmetric++
    for (const side of ['left', 'right']) for (const key of Object.keys(pose[side])) {
      assert.ok(pose[side][key] >= jointLimits[key][0] && pose[side][key] <= jointLimits[key][1], `${side}.${key}`)
    }
    for (const side of ['leftLeg', 'rightLeg']) for (const [key, limit] of Object.entries({ lift:'legLift', bend:'knee', splay:'splay', turn:'hipTurn', ankle:'ankle' })) {
      assert.ok(pose[side][key] >= jointLimits[limit][0] && pose[side][key] <= jointLimits[limit][1], `${side}.${key}`)
    }
    for (const joint of joints) for (const key of Object.keys(pose[joint])) {
      const delta = key === 'turn' ? angleDistance(pose[joint][key], previous[joint][key]) : Math.abs(pose[joint][key] - previous[joint][key])
      assert.ok(delta < 3, `pose discontinuity: ${motion.phase} ${joint}.${key} ${delta}`)
    }
    previous = structuredClone(pose)
  }
  assert.equal(phases.size, 7)
  assert.ok(thrustTime > 0 && thrustTime < 240 * .08)
  assert.ok(asymmetric > 300)
  assert.ok(new Set(rests.slice(1).map((n, i) => n - rests[i])).size > 2, 'rest timing should vary')
})

test('pose interpolation takes the shortest wrist roll and preserves all endpoints', () => {
  const out = createLivePose()
  blendCatPose({ left: { ...poses.waveOut.right, turn: 179 } }, { left: { ...poses.waveOut.right, turn: -179 } }, .5, out)
  close(Math.abs(out.left.turn), 180)
  for (const p of Object.values(poses)) {
    blendCatPose(p, p, .5, out)
    for (const side of ['left','right']) if (p[side]) for (const key of Object.keys(p[side])) close(out[side][key], p[side][key])
  }
})

test('pack acceleration is explicit; expressive strokes alone do not accelerate the center of mass', () => {
  const drift = createCatDrift()
  Object.assign(drift.state.position, { x:0, y:0, z:0 })
  Object.assign(drift.state.velocity, { x:0, y:0, z:0 })
  for (let i = 0; i < 120 * 60; i++) drift.advance(1 / 120)
  assert.deepEqual(drift.state.position, { x:0, y:0, z:0 })
  assert.deepEqual(drift.state.velocity, { x:0, y:0, z:0 })
})

test('palms face the viewer during either wave and turn away in a relaxed glove pose', () => {
  const rig = createCatRig()
  assert.equal(rig.bones.length, boneCount)
  rig.update(poses.neutral)
  assert.ok(rig.bones[4][10] < -.9 && rig.bones[7][10] < -.9)
  rig.update(poses.waveOut); assert.ok(rig.bones[7][10] > .9)
  rig.update(poses.leftOut); assert.ok(rig.bones[4][10] > .9)
})

test('both wrists turn inward continuously as the hand rises to wave', () => {
  const rig = createCatRig()
  for (const [clip, side, prefix, wristBone, outward] of [
    ['wave', 'right', 'wave', 7, 1],
    ['leftWave', 'left', 'left', 4, -1],
  ]) {
    const frames = clips[clip]
    const raised = frames.findIndex(([key]) => key === prefix + 'Out')
    let previousTurn = 172
    for (const [key] of frames.slice(1, raised + 1)) {
      const turn = poses[key][side].turn
      const delta = ((turn - previousTurn + 540) % 360) - 180
      assert.ok(delta >= 0, `${key} reverses the wrist roll`)
      previousTurn = turn
    }

    rig.update(poses[prefix + 'Lift'])
    const forearm = rig.bones[wristBone - 1], wrist = rig.bones[wristBone]
    const palmSide = forearm[0] * wrist[8] + forearm[1] * wrist[9] + forearm[2] * wrist[10]
    assert.ok(palmSide * outward < -.8, `${side} palm should face inward during the lift`)
  }
})

test('pack thrust includes local torso articulation as well as global orientation', () => {
  const drift = createCatDrift(), { state } = drift
  state.orientation = quaternion()
  Object.assign(state.velocity, { x:0, y:0, z:0 })
  applyLocalThrust(state, 1, 1, quaternion(0, Math.PI / 2, 0))
  close(state.velocity.x, .006); close(state.velocity.y, -.014); close(state.velocity.z, 0)
})

test('gestures blend over coasting, sleep keeps subtle articulation, suspension rejects hidden time', () => {
  const motion = createCatLocomotion(), mixer = createCatPoseMixer()
  for (let i = 0; i < 240; i++) {
    const base = motion.advance(1 / 60, true)
    const out = mixer.mix(base, poses.waveOut, poses.waveIn, .4, 'wave', 1 / 60)
    assert.ok(Number.isFinite(out.right.swing))
  }
  const pose = structuredClone(motion.pose)
  for (const gap of [30, Infinity, NaN, -1]) motion.advance(gap)
  assert.deepEqual(motion.pose, pose)
  const asleep = structuredClone(mixer.mix(motion.advance(.1, true), poses.rest, poses.rest, 1, 'sleeping', .1))
  const later = mixer.mix(motion.advance(.1, true), poses.rest, poses.rest, 1, 'sleeping', .1)
  assert.ok(later.eyeOpen < .2)
  assert.notEqual(later.head[0], asleep.head[0])
  assert.ok(later.leftLeg.bend > 60)
})
