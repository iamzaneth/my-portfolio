export const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x))
export const ease = (x: number, target: number, rate: number, dt: number) => target + (x - target) * Math.exp(-rate * dt)
export function ramp(a: number, b: number, time: number) {
  const p = clamp((time-a)/(b-a),0,1)
  return p*p*(3-2*p)
}

type Quaternion = { x: number; y: number; z: number; w: number }

export function quaternion(x = 0, y = 0, z = 0): Quaternion {
  const a = x / 2, b = y / 2, c = z / 2
  const sx = Math.sin(a), cx = Math.cos(a), sy = Math.sin(b), cy = Math.cos(b), sz = Math.sin(c), cz = Math.cos(c)
  return { x: sx * cy * cz + cx * sy * sz, y: cx * sy * cz - sx * cy * sz,
    z: cx * cy * sz + sx * sy * cz, w: cx * cy * cz - sx * sy * sz }
}

export function matrix(out: Float32Array, q: Quaternion, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const xx = q.x * 2, yy = q.y * 2, zz = q.z * 2
  const a = q.x * xx, b = q.x * yy, c = q.x * zz, d = q.y * yy, e = q.y * zz, f = q.z * zz
  const g = q.w * xx, h = q.w * yy, i = q.w * zz
  out[0] = (1-d-f)*sx; out[1] = (b+i)*sx; out[2] = (c-h)*sx; out[3] = 0
  out[4] = (b-i)*sy; out[5] = (1-a-f)*sy; out[6] = (e+g)*sy; out[7] = 0
  out[8] = (c+h)*sz; out[9] = (e-g)*sz; out[10] = (1-a-d)*sz; out[11] = 0
  out[12] = x; out[13] = y; out[14] = z; out[15] = 1
  return out
}

// All joints are affine transforms with the same final row [0, 0, 0, 1].
export function multiplyMatrix(a: Float32Array, b: Float32Array, out: Float32Array) {
  for (let col = 0; col < 16; col += 4) {
    const x = b[col], y = b[col+1], z = b[col+2]
    for (let row = 0; row < 3; row++) {
      out[col+row] = a[row]*x + a[4+row]*y + a[8+row]*z + (col === 12 ? a[12+row] : 0)
    }
    out[col+3] = col === 12 ? 1 : 0
  }
  return out
}
