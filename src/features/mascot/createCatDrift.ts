import { clamp, multiplyQuaternion, quaternion, radians, rotateVector, slerp, type Quaternion, type Vector3 } from './spatialMath.ts'

export type SpatialState = { position: Vector3; velocity: Vector3; orientation: Quaternion; angularVelocity: Vector3 }
export const spatialBounds = { x: .095, y: .08, z: .085 }
const maxSpeed = { x: .011, y: .009, z: .0065 }
const angularBounds = { x: radians(24), y: radians(62), z: radians(28) }
const stepSize = 1 / 120

export function orientationAngles(q: Quaternion) {
  return {
    x: Math.atan2(2 * (q.w * q.x - q.y * q.z), 1 - 2 * (q.x * q.x + q.y * q.y)),
    y: Math.asin(clamp(2 * (q.x * q.z + q.w * q.y), -1, 1)),
    z: Math.atan2(2 * (q.w * q.z - q.x * q.y), 1 - 2 * (q.y * q.y + q.z * q.z)),
  }
}

export function projectedCatPosition(position: Vector3, width: number, height: number) {
  const scale = 1 / (1 - position.z)
  return { x: position.x * width * scale, y: position.y * height * scale, scale }
}

// Force is in body coordinates: exhaust points -Y, so thrust points +Y.
// Pack mounting is behind and slightly offset from the center of mass.
export function applyLocalThrust(state: SpatialState, strength: number, seconds: number, bodyOrientation?: Quaternion) {
  const local = { x: 0, y: .014 * strength, z: .006 * strength }
  if (bodyOrientation) rotateVector(bodyOrientation, local, local)
  const force = rotateVector(state.orientation, local, { x: 0, y: 0, z: 0 })
  state.velocity.x += force.x * seconds; state.velocity.y -= force.y * seconds; state.velocity.z += force.z * seconds
  const offset = { x: -.012, y: -.025, z: -.06 }
  if (bodyOrientation) rotateVector(bodyOrientation, offset, offset)
  state.angularVelocity.x += (offset.y * local.z - offset.z * local.y) * seconds * 5
  state.angularVelocity.y += (offset.z * local.x - offset.x * local.z) * seconds * 5
  state.angularVelocity.z += (offset.x * local.y - offset.y * local.x) * seconds * 5
}

export function createCatDrift(seed = 0x7a9e14) {
  const state: SpatialState = {
    position: { x: .018, y: -.012, z: -.018 }, velocity: { x: -.004, y: .0032, z: .0038 },
    orientation: quaternion(radians(10), radians(-28), radians(-9)),
    angularVelocity: { x: .006, y: .028, z: -.007 },
  }
  const previous = { position: { ...state.position }, orientation: { ...state.orientation } }
  const presentation = { position: { ...state.position }, orientation: { ...state.orientation } }
  let remainder = 0, elapsed = 0, impulseAt = 11
  const delta = { x: 0, y: 0, z: 0, w: 1 }
  const axes = ['x', 'y', 'z'] as const
  function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  // Only the outer region exerts a force. The middle has no centering spring.
  const edgeForce = (position: number, bound: number, force: number) => {
    const edge = Math.max(0, Math.abs(position) / bound - .62) / .38
    return -Math.sign(position) * edge * edge * force
  }
  return {
    state,
    get elapsed() { return elapsed },
    presentation() {
      const alpha = clamp(remainder / stepSize, 0, 1)
      for (const axis of axes) presentation.position[axis] = previous.position[axis] + (state.position[axis] - previous.position[axis]) * alpha
      slerp(previous.orientation, state.orientation, alpha, presentation.orientation)
      return presentation
    },
    advance(seconds: number, thrust = 0, bodyOrientation?: Quaternion) {
      // A suspended clock is never caught up. The owner also resets its RAF epoch.
      if (!Number.isFinite(seconds) || seconds <= 0 || seconds > .12) return state
      remainder += seconds
      while (remainder + 1e-10 >= stepSize) {
        remainder -= stepSize; elapsed += stepSize
        for (const axis of axes) previous.position[axis] = state.position[axis]
        Object.assign(previous.orientation, state.orientation)
        if (elapsed >= impulseAt) {
          impulseAt = elapsed + 12 + random() * 15
          for (const axis of axes) {
            // Limb balance can adjust attitude. Changes of linear momentum in
            // free space are reserved for the visible, body-local pack thrust.
            state.angularVelocity[axis] += (random() - .5) * .013
          }
        }
        if (thrust > 0) applyLocalThrust(state, thrust, stepSize, bodyOrientation)
        const angles = orientationAngles(state.orientation)
        for (const axis of axes) {
          state.velocity[axis] += edgeForce(state.position[axis], spatialBounds[axis], .008) * stepSize
          state.velocity[axis] *= Math.exp(-.012 * stepSize)
          state.velocity[axis] = clamp(state.velocity[axis], -maxSpeed[axis], maxSpeed[axis])
          state.position[axis] += state.velocity[axis] * stepSize
          state.angularVelocity[axis] += edgeForce(angles[axis], angularBounds[axis], .038) * stepSize
          state.angularVelocity[axis] *= Math.exp(-.012 * stepSize)
          state.angularVelocity[axis] = clamp(state.angularVelocity[axis], -.045, .045)
        }
        delta.x = state.angularVelocity.x * stepSize * .5
        delta.y = state.angularVelocity.y * stepSize * .5
        delta.z = state.angularVelocity.z * stepSize * .5
        delta.w = 1
        multiplyQuaternion(state.orientation, delta, state.orientation)
      }
      return state
    },
  }
}
