export type Vector3 = { x: number; y: number; z: number }
export type Quaternion = Vector3 & { w: number }
export const radians = (degrees: number) => degrees * Math.PI / 180
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))

export function quaternion(x = 0, y = 0, z = 0): Quaternion {
  const a = x / 2, b = y / 2, c = z / 2
  const sx = Math.sin(a), cx = Math.cos(a), sy = Math.sin(b), cy = Math.cos(b), sz = Math.sin(c), cz = Math.cos(c)
  return { x: sx * cy * cz + cx * sy * sz, y: cx * sy * cz - sx * cy * sz,
    z: cx * cy * sz + sx * sy * cz, w: cx * cy * cz - sx * sy * sz }
}

export function multiplyQuaternion(a: Quaternion, b: Quaternion, out: Quaternion) {
  const x = a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y
  const y = a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x
  const z = a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w
  const w = a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
  const length = Math.hypot(x, y, z, w) || 1
  out.x = x / length; out.y = y / length; out.z = z / length; out.w = w / length
  return out
}

export function rotateVector(q: Quaternion, v: Vector3, out: Vector3) {
  const { x, y, z } = v
  const tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x)
  out.x = x + q.w * tx + q.y * tz - q.z * ty
  out.y = y + q.w * ty + q.z * tx - q.x * tz
  out.z = z + q.w * tz + q.x * ty - q.y * tx
  return out
}

export function slerp(a: Quaternion, b: Quaternion, t: number, out: Quaternion) {
  let dot = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w
  const sign = dot < 0 ? -1 : 1
  dot = Math.min(1, Math.abs(dot))
  const angle = Math.acos(dot), sine = Math.sin(angle)
  const left = sine > .001 ? Math.sin((1 - t) * angle) / sine : 1 - t
  const right = (sine > .001 ? Math.sin(t * angle) / sine : t) * sign
  const x = a.x * left + b.x * right, y = a.y * left + b.y * right
  const z = a.z * left + b.z * right, w = a.w * left + b.w * right
  const length = Math.hypot(x, y, z, w) || 1
  out.x = x / length; out.y = y / length; out.z = z / length; out.w = w / length
  return out
}

export function matrix(out: Float32Array, q: Quaternion, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const xx = q.x * 2, yy = q.y * 2, zz = q.z * 2
  const a = q.x * xx, b = q.x * yy, c = q.x * zz, d = q.y * yy, e = q.y * zz, f = q.z * zz
  const g = q.w * xx, h = q.w * yy, i = q.w * zz
  out.set([(1-d-f)*sx,(b+i)*sx,(c-h)*sx,0, (b-i)*sy,(1-a-f)*sy,(e+g)*sy,0,
    (c+h)*sz,(e-g)*sz,(1-a-d)*sz,0, x,y,z,1])
  return out
}

export function multiplyMatrix(a: Float32Array, b: Float32Array, out: Float32Array) {
  // Callers use a distinct output, including the rig's persistent bone buffers.
  for (let column = 0; column < 4; column++) for (let row = 0; row < 4; row++) {
    let sum = 0
    for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[column * 4 + k]
    out[column * 4 + row] = sum
  }
  return out
}
