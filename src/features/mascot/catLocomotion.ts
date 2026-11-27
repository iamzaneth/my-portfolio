import type { ArmPose, CatPose, LegPose } from '../../../assets/source/mascot/character.ts'
import { clamp } from './spatialMath.ts'

export type LocomotionPhase = 'relaxedFloat' | 'anticipation' | 'forwardReach' | 'swimStroke' | 'gentleKick' | 'glide' | 'recovery'
const arm = (swing = 25, bend = 15, wrist = -15, turn = 172, reach = 0): ArmPose => ({ swing, bend, wrist, turn, reach })
const leg = (lift = -29, bend = 56, splay = 10, turn = 0, ankle = -9): LegPose => ({ lift, bend, splay, turn, ankle })
const neutralArm = arm()
export const jointLimits = {
  swing: [5, 118], bend: [4, 87], wrist: [-34, 34], turn: [-180, 180], reach: [0, 42],
  legLift: [-62, -12], knee: [28, 96], splay: [5, 19], hipTurn: [-12, 12], ankle: [-30, 9],
} as const

export function createLivePose() {
  return { left: arm(), right: arm(), leftLeg: leg(), rightLeg: leg(), body: [0, 0, 0], head: [0, 0, 0],
    gaze: [0, 0], breath: 0, eyeOpen: 1, jet: 0 }
}
export type LivePose = ReturnType<typeof createLivePose>
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
const eye = (p: CatPose) => p.eyeOpen ?? (p.lid === 'closed' || p.lid === 'happy' ? .12 : p.lid === 'half' ? .5 : 1)
const armKeys = ['swing', 'bend', 'wrist', 'turn', 'reach'] as const
const legKeys = ['lift', 'bend', 'splay', 'turn', 'ankle'] as const
const legLimitKeys = ['legLift', 'knee', 'splay', 'hipTurn', 'ankle'] as const
const sides = ['left', 'right'] as const
const limited = (value: number, range: readonly [number, number]) => clamp(value, range[0], range[1])
function legacyLeg(p: CatPose, side: number, key: typeof legKeys[number]) {
  const tuck = Math.abs(p.legs?.[side] ?? 3)
  return key === 'lift' ? -25 - tuck * .65 : key === 'bend' ? 48 + tuck * .65
    : key === 'splay' ? 7 + tuck * .4 : key === 'ankle' ? -7 - (p.soles?.[side] ?? 0) * 19 : 0
}

// Joint-space blending only: fixed geometry, no sprite crossfades or limb scaling.
// This also normalizes the retained gesture catalog into the same local rig.
export function blendCatPose(a: CatPose, b: CatPose, t: number, out: LivePose) {
  t = clamp(t, 0, 1)
  for (const side of sides) {
    for (const key of armKeys) {
      const from = a[side]?.[key] ?? neutralArm[key], to = b[side]?.[key] ?? neutralArm[key]
      const value = key === 'turn' ? from + (((to - from + 540) % 360) - 180) * t : mix(from, to, t)
      out[side][key] = key === 'turn' ? ((value + 540) % 360) - 180 : limited(value, jointLimits[key])
    }
  }
  for (let side = 0; side < 2; side++) {
    const key = side === 0 ? 'leftLeg' : 'rightLeg'
    for (let i = 0; i < legKeys.length; i++) {
      const k = legKeys[i]
      out[key][k] = limited(mix(a[key]?.[k] ?? legacyLeg(a, side, k), b[key]?.[k] ?? legacyLeg(b, side, k), t), jointLimits[legLimitKeys[i]])
    }
  }
  for (let i = 0; i < 3; i++) {
    out.body[i] = mix(a.body?.[i] ?? 0, b.body?.[i] ?? 0, t)
    out.head[i] = mix(a.head?.[i] ?? 0, b.head?.[i] ?? 0, t)
  }
  for (let i = 0; i < 2; i++) out.gaze[i] = mix(a.gaze?.[i] ?? 0, b.gaze?.[i] ?? 0, t)
  out.breath = mix(a.breath ?? 0, b.breath ?? 0, t)
  out.eyeOpen = mix(eye(a), eye(b), t)
  out.jet = mix(a.jet ?? 0, b.jet ?? 0, t)
  return out
}

// Left-leading maneuver. Mirroring swaps the chains, never the character mesh
// or its asymmetric face, insignia and equipment.
export const locomotionPoses: Record<LocomotionPhase, CatPose> = {
  relaxedFloat: { left: arm(31, 25, -12, 156, 10), right: arm(24, 29, -17, 166, 7), leftLeg: leg(-34, 64, 10, -3, -12), rightLeg: leg(-26, 53, 12, 3, -6), head: [1, -3, 0] },
  anticipation: { left: arm(36, 44, -12, 112, 25), right: arm(28, 45, -18, 148, 15), leftLeg: leg(-48, 81, 11, -3, -17), rightLeg: leg(-40, 73, 13, 2, -13), body: [-3, 3, -2], head: [-3, 8, -2] },
  forwardReach: { left: arm(64, 14, -10, 42, 41), right: arm(36, 37, -8, 140, 23), leftLeg: leg(-50, 85, 10, -3, -16), rightLeg: leg(-37, 68, 13, 4, -12), body: [-5, 5, -3], head: [-4, 10, -2] },
  swimStroke: { left: arm(75, 46, -18, 107, 10), right: arm(52, 18, -12, 24, 39), leftLeg: leg(-25, 44, 13, 3, -2), rightLeg: leg(-46, 78, 10, -4, -17), body: [4, -3, 3], head: [1, -5, 1] },
  gentleKick: { left: arm(45, 36, -16, 158, 4), right: arm(69, 27, -10, 68, 25), leftLeg: leg(-16, 34, 11, 4, 3), rightLeg: leg(-38, 65, 14, -2, -13), body: [3, -4, 2], head: [2, -4, 1] },
  glide: { left: arm(20, 24, -15, 164, 12), right: arm(32, 21, -12, 148, 10), leftLeg: leg(-30, 58, 12, -2, -9), rightLeg: leg(-35, 66, 10, 4, -14), body: [2, 0, -2], head: [1, -2, 0] },
  recovery: { left: arm(30, 28, -13, 157, 11), right: arm(25, 26, -17, 164, 8), leftLeg: leg(-35, 65, 11, -3, -11), rightLeg: leg(-28, 55, 12, 2, -7), body: [0, 1, -1], head: [1, -3, 0] },
}
const phases = Object.keys(locomotionPoses) as LocomotionPhase[]
const mirrors = Object.fromEntries(phases.map(key => {
  const p = locomotionPoses[key]
  return [key, { ...p, left: p.right, right: p.left, leftLeg: p.rightLeg, rightLeg: p.leftLeg,
    body: p.body?.map((v, i) => i ? -v : v), head: p.head?.map((v, i) => i ? -v : v) }]
})) as Record<LocomotionPhase, CatPose>

export function createCatLocomotion(seed = 0x94c21) {
  const pose = createLivePose(), target = createLivePose()
  const segmentStart = createLivePose(), segmentEnd = createLivePose()
  blendCatPose(locomotionPoses.recovery, locomotionPoses.recovery, 0, segmentStart)
  blendCatPose(locomotionPoses.relaxedFloat, locomotionPoses.relaxedFloat, 0, segmentEnd)
  let elapsed = 0, began = 0, duration = 2.8, index = 0, mirrored = false, intensity = 1, correction = false, activity = 1
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const durations = [0, 1.25, 1.9, 2.1, 1.35, 3.8, 1.8]
  return {
    pose,
    get phase() { return phases[index] },
    get progress() { return clamp((elapsed - began) / duration, 0, 1) },
    advance(seconds: number, restrained = false) {
      if (!Number.isFinite(seconds) || seconds < 0 || seconds > .12) return pose
      elapsed += seconds
      while (elapsed - began >= duration) {
        // Retain the actual endpoint before choosing a different leading side.
        // Mirroring or variation must never replace the starting joint pose.
        blendCatPose(segmentEnd, segmentEnd, 0, segmentStart)
        began += duration; index = (index + 1) % phases.length
        if (index === 1) { mirrored = random() > .5; intensity = .82 + random() * .18; correction = random() > .45 }
        duration = index ? durations[index] * (.9 + random() * .24) : 10 + random() * 10
        blendCatPose(locomotionPoses.relaxedFloat, (mirrored ? mirrors : locomotionPoses)[phases[index]], index ? intensity : 0, segmentEnd)
      }
      activity = mix(activity, restrained ? .08 : 1, 1 - Math.exp(-seconds * 3.5))
      const t = clamp((elapsed - began) / duration, 0, 1)
      blendCatPose(segmentStart, segmentEnd, smooth(t), target)
      // Overlap: head leads the shoulder, elbow and boot settle later.
      const from = segmentStart, to = segmentEnd
      for (let i = 0; i < 3; i++) target.head[i] = mix(from.head?.[i] ?? 0, to.head?.[i] ?? 0, smooth(t * 1.4))
      target.left.bend = mix(from.left?.bend ?? 25, to.left?.bend ?? 25, smooth((t - .08) / .92))
      target.right.bend = mix(from.right?.bend ?? 25, to.right?.bend ?? 25, smooth((t - .17) / .83))
      target.leftLeg.ankle = mix(from.leftLeg?.ankle ?? -9, to.leftLeg?.ankle ?? -9, smooth((t - .18) / .82))
      blendCatPose(locomotionPoses.relaxedFloat, target, activity, pose)
      // Small, independent secondary motion continues during social actions and
      // sleep. These are joint rotations, never periodic center-of-mass forces.
      const quiet = restrained ? .3 : 1
      pose.head[1] += Math.sin(elapsed * .47) * 2 * quiet
      pose.head[0] += Math.sin(elapsed * .71 + 1.4) * 1.3 * quiet
      pose.body[0] += Math.sin(elapsed * .53) * 1.2 * quiet
      pose.body[2] += Math.sin(elapsed * .31 + .8) * .9 * quiet
      pose.left.bend += Math.sin(elapsed * .83) * 2 * quiet
      pose.right.bend += Math.sin(elapsed * .69 + 1.8) * 2 * quiet
      pose.leftLeg.bend += Math.sin(elapsed * .59 + .7) * 2 * quiet
      pose.rightLeg.bend += Math.sin(elapsed * .73 + 2.6) * 2 * quiet
      pose.breath = .6 + Math.sin(elapsed * 1.1) * .35
      // Most strokes are expressive balance adjustments. Only a visible pack
      // correction accelerates the center of mass; the subsequent glide coasts.
      pose.jet = !restrained && correction && index === 3 ? Math.sin(Math.PI * t) ** 2 * .72 : 0
      return pose
    },
  }
}

export function createCatPoseMixer() {
  const gesture = createLivePose(), pose = createLivePose()
  let weight = 0
  return {
    pose,
    mix(base: CatPose, from: CatPose, to: CatPose, progress: number, action: string, seconds: number) {
      const social = !['idle', 'blink', 'doubleBlink'].includes(action)
      weight = mix(weight, social ? 1 : 0, 1 - Math.exp(-seconds * 8))
      blendCatPose(from, to, smooth(progress), gesture)
      for (let i = 0; i < 3; i++) {
        gesture.body[i] = (base.body?.[i] ?? 0) * .35
        gesture.head[i] = (base.head?.[i] ?? 0) * .5
      }
      gesture.head[1] += gesture.gaze[0] * 4
      gesture.head[0] += gesture.gaze[1] * 3
      const asleep = ['fallingAsleep', 'sleeping', 'waking'].includes(action)
      if (asleep) {
        gesture.head[0] += 7 * (1 - gesture.eyeOpen)
        gesture.body[0] += 3 * (1 - gesture.eyeOpen)
        gesture.leftLeg.lift -= 12 * (1 - gesture.eyeOpen); gesture.leftLeg.bend += 18 * (1 - gesture.eyeOpen)
        gesture.rightLeg.lift -= 9 * (1 - gesture.eyeOpen); gesture.rightLeg.bend += 14 * (1 - gesture.eyeOpen)
      }
      blendCatPose(base, gesture, weight, pose)
      // Blinks and looking never fight the locomotion layer.
      pose.eyeOpen = gesture.eyeOpen
      pose.gaze[0] = gesture.gaze[0]; pose.gaze[1] = gesture.gaze[1]
      pose.breath = base.breath ?? 0
      pose.jet = Math.max((base.jet ?? 0) * (1 - weight), gesture.jet * weight)
      return pose
    },
  }
}
