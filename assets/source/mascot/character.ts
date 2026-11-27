import { matrix, multiplyMatrix, quaternion, radians } from '../../../src/features/mascot/spatialMath.ts'

export type ArmPose = { swing: number; bend: number; wrist: number; turn: number; reach: number }
export type CatPose = { breath?: number; lid?: string; gaze?: readonly number[]; left?: ArmPose; right?: ArmPose;
  legs?: readonly number[]; soles?: readonly number[]; tail?: number; smile?: boolean; jet?: number }

// All measurements are model units, shared by the offline renderer and GPU rig.
// +Y is up; +Z is the face. Exactly two fixed-length arm/leg chains.
export const proportions = {
  helmet: [22.95, 15.5, 14], head: [14.31, 10.3, 7.8], torso: [17.664, 14, 9.5],
  shoulder: [15.616, -3.8, 0], hip: [8.1, -19, -.5],
  upperArm: 8, forearm: 6.5, paw: 5.2, thigh: 7.5, shin: 6.5, boot: [4.7, 4.7, 6],
} as const
export const boneCount = 20
export const vertexStride = 17

export function createCatModel(p: Record<string, string>) {
  const vertices: number[] = []
  const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  const material = (dark: string, base: string, light: string, emission = 0) => [...rgb(dark), ...rgb(base), ...rgb(light), emission]
  const suit = material('#47567f', '#a6b6d5', '#e6efff')
  const shell = material('#6876a8', '#c4c2fe', '#fcf8ff')
  const steel = material('#141b32', '#47567f', '#72869b')
  const visor = material('#141b32', '#29385a', '#40527d')
  const fur = material(p.ink, p.coat, p.edge)
  const muzzle = material(p.whiteShadow, p.whiteMid, p.white)
  const pink = material(p.earShadow, p.ear, p.nose)
  const pad = material(p.padShadow, p.padBase, p.padHighlight)
  const gold = material(p.goldShadow, p.iris, p.yellow, .5)
  const ink = material(p.ink, p.ink, p.coat)
  const blue = material('#47567f', '#68a9ef', '#a8c7f2', .65)
  const lilac = material('#5c58a2', '#a391f3', '#c4c2fe', .2)
  const glint = material('#a8c7f2', '#e6efff', '#fcf8ff', 1)
  type Point = readonly number[]
  function vertex(point: Point, normal: Point, bone: number, color: number[]) {
    const width = bone === 1 || bone === 15 || bone === 16 ? 1.35 : bone === 0 || bone === 19 || bone === 17 || bone === 18 ? 1.28 : 1
    const length = Math.hypot(normal[0] / width, normal[1], normal[2]) || 1
    vertices.push(point[0] * width, point[1], point[2], normal[0] / width / length, normal[1] / length, normal[2] / length,
      ...color.slice(0, 9), bone, color[9])
  }
  function triangle(a: Point, b: Point, c: Point, na: Point, nb: Point, nc: Point, bone: number, color: number[]) {
    vertex(a, na, bone, color); vertex(b, nb, bone, color); vertex(c, nc, bone, color)
  }
  function ellipsoid(center: Point, radius: Point, bone: number, color: number[] | ((x: number, y: number, z: number) => number[]), segments = 20, rings = 12,
    visible: (x: number, y: number, z: number) => boolean = () => true) {
    const maximum = Math.max(...radius)
    if (maximum < 2) { segments = Math.min(segments, 8); rings = Math.min(rings, 4) }
    else if (maximum < 5) { segments = Math.min(segments, 12); rings = Math.min(rings, 8) }
    const point = (u: number, v: number) => {
      const n = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)]
      const normal = n.map((x, i) => x / radius[i]), length = Math.hypot(...normal)
      return { p: n.map((x, i) => center[i] + x * radius[i]), n: normal.map(x => x / length), raw: n }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < segments; i++) {
      const a = point(i / segments * Math.PI * 2, j / rings * Math.PI)
      const b = point((i + 1) / segments * Math.PI * 2, j / rings * Math.PI)
      const c = point((i + 1) / segments * Math.PI * 2, (j + 1) / rings * Math.PI)
      const d = point(i / segments * Math.PI * 2, (j + 1) / rings * Math.PI)
      const mid = a.raw.map((x, k) => (x + b.raw[k] + c.raw[k] + d.raw[k]) / 4)
      if (!visible(...mid as [number, number, number])) continue
      const surface = typeof color === 'function' ? color(...mid as [number, number, number]) : color
      triangle(a.p, b.p, c.p, a.n, b.n, c.n, bone, surface)
      triangle(a.p, c.p, d.p, a.n, c.n, d.n, bone, surface)
    }
  }
  function box(center: Point, half: Point, bone: number, color: number[], bevel = .6) {
    // Rounded box sampled as six rounded faces. Panels stay planar, corners round.
    for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
      const u = (axis + 1) % 3, v = (axis + 2) % 3
      const grid = Math.max(...half) < 2 ? [-1, 1] : [-1, -.72, .72, 1]
      function point(a: number, b: number) {
        const raw = [0, 0, 0]; raw[axis] = side * half[axis]; raw[u] = a * half[u]; raw[v] = b * half[v]
        const core = raw.map((x, k) => Math.max(-half[k] + bevel, Math.min(half[k] - bevel, x)))
        const normal = raw.map((x, k) => x - core[k]), length = Math.hypot(...normal)
        return { n: normal.map(x => x / length), p: core.map((x, k) => center[k] + x + normal[k] / length * bevel) }
      }
      for (let j = 0; j < grid.length - 1; j++) for (let i = 0; i < grid.length - 1; i++) {
        const a = point(grid[i], grid[j]), b = point(grid[i + 1], grid[j]), c = point(grid[i + 1], grid[j + 1]), d = point(grid[i], grid[j + 1])
        const first = side > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]
        first.forEach(p => vertex(p.p, p.n, bone, color))
      }
    }
  }
  function ear(side: number) {
    const points = [[side * 3.5, 20.5, 7], [side * 9.5, 25, 4.5], [side * 10.3, 17.5, 6.5]]
    const back = points.map(a => [a[0], a[1], a[2] - 4])
    const n = [0, 0, 1], rear = [0, 0, -1]
    triangle(points[0], points[1], points[2], n, n, n, 1, fur)
    triangle(back[2], back[1], back[0], rear, rear, rear, 1, fur)
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3
      triangle(points[i], back[i], back[j], n, n, n, 1, fur)
      triangle(points[i], back[j], points[j], n, n, n, 1, fur)
    }
    triangle([side * 5.5, 20.1, 7.1], [side * 8.8, 23.1, 5.7], [side * 9, 18.5, 7.1], n, n, n, 1, pink)
  }
  // Broad body, short collar and a hollow helmet. The face occupies the opening;
  // the rear shell and pack are real surfaces, hidden correctly by the depth test.
  ellipsoid([0, -10, 0], [proportions.torso[0] / 1.28, proportions.torso[1], proportions.torso[2]], 0, suit)
  ellipsoid([0, -13, 5.2], [10.7, 8.1, 5.6], 0, muzzle)
  ellipsoid([0, -20.5, 0], [10.8, 2.3, 8.6], 0, steel)
  ellipsoid([0, -.8, 0], [10.8, 2.4, 9], 0, steel)
  ellipsoid([0, .4, .2], [11, 1, 9.1], 0, lilac)
  box([-4.3, -6, 9.2], [4.8, 2.9, .9], 0, steel)
  box([-6.1, -5.7, 10.2], [1.5, 1.6, .35], 0, blue, .2)
  box([-2.8, -5.7, 10.2], [.5, 1.5, .35], 0, lilac, .1)
  box([4.9, -6.2, 9.2], [2.6, 3.1, .9], 0, lilac)
  // Asymmetric Z badge is geometry and never mirrored between views.
  box([4.9, -4.7, 10.2], [1.5, .3, .2], 0, glint, .15)
  box([4.9, -7.7, 10.2], [1.5, .3, .2], 0, glint, .15)
  for (let i = 0; i < 4; i++) box([5.9 - i * .65, -5.2 - i * .65, 10.2], [.4, .4, .2], 0, glint, .15)
  box([0, -17.8, 10.5], [2.4, 1.1, .6], 0, steel)
  box([0, -17.6, 11.2], [.8, .5, .15], 0, blue, .1)
  box([0, -9, -11.2], [10.3, 11.3, 4.9], 19, steel, 2)
  box([0, -8.8, -15.8], [7.4, 8.5, .6], 19, suit, 1)
  box([0, -7.5, -16.5], [4.6, .7, .25], 19, blue, .25)
  box([0, -10.5, -16.5], [4.6, .5, .25], 19, lilac, .25)
  for (const side of [-1, 1]) {
    ellipsoid([side * 8.5, -12, -12], [3.3, 10, 3.8], 19, suit, 12, 8)
    ellipsoid([side * 8.5, -21.5, -12], [3.2, 2.3, 3.4], 19, steel, 12, 6)
    const exhaust = side < 0 ? 17 : 18
    ellipsoid([side * 8.5, -26.7, -12], [1.9, 6, 2], exhaust, lilac, 10, 6)
    ellipsoid([side * 8.5, -24.8, -12], [.9, 3.7, 1], exhaust, glint, 10, 6)
  }
  // A compact bent tail, connected behind the right hip, outside the pack.
  ellipsoid([11.6, -18, -5.5], [4, 3, 4.5], 14, fur, 12, 8)
  ellipsoid([16.1, -19.8, -5.4], [4.6, 3.1, 3.2], 14, fur, 12, 8)
  ellipsoid([19.2, -17.2, -5.5], [3.1, 4.5, 3], 14, fur, 12, 8)
  ellipsoid([18.7, -13.6, -5.5], [2.8, 2.8, 3], 14, fur, 12, 8)
  ellipsoid([0, 15, 0], [16.6, 15, 13.4], 1, visor, 28, 18, (_x, _y, z) => z < .22)
  ellipsoid([0, 15, 0], [proportions.helmet[0] / 1.35, proportions.helmet[1], proportions.helmet[2]], 1, (x, _y, z) => z < -.65 && Math.abs(x) < .12 ? lilac : shell, 28, 18, (_x, _y, z) => z < .26)
  // Ring around the open forward hemisphere.
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * Math.PI * 2
    ellipsoid([Math.cos(a) * 16.2, 15 + Math.sin(a) * 14.7, 4.3], [1.05, 1.05, 1.4], 1, i < 32 ? shell : steel, 6, 4)
  }
  ellipsoid([0, 14.3, 3.1], [proportions.head[0] / 1.35, proportions.head[1], proportions.head[2]], 1, fur, 24, 16)
  ear(-1); ear(1)
  ellipsoid([-4, 10.1, 9], [5.1, 3.7, 2.4], 1, muzzle, 16, 10)
  ellipsoid([4, 10.1, 9], [5.1, 3.7, 2.4], 1, muzzle, 16, 10)
  ellipsoid([0, 11.3, 11.3], [1.7, 1, .65], 1, pink, 10, 6)
  box([0, 9.9, 11.5], [.35, .65, .2], 1, ink, .15)
  for (const side of [-1, 1]) {
    ellipsoid([side * 4.5, 0, 0], [2.4, 2.7, .8], 15, gold, 12, 8)
    ellipsoid([side * 4.5, 0, .75], [.65, 2.1, .35], 16, ink, 8, 6)
    ellipsoid([side * 4.5 - .7, 1, .9], [.6, .6, .25], 16, glint, 8, 6)
    box([side * 16.4, 13, .5], [1.4, 3.5, 3.4], 1, steel)
    box([side * 17.8, 14, 1.4], [.35, 1.5, 1], 1, side < 0 ? blue : lilac, .2)
  }
  // Small glass reflections sit on the actual helmet volume.
  ellipsoid([-10.6, 23.4, 8], [1, 3.1, .65], 1, glint, 10, 8)
  ellipsoid([-13.6, 19.4, 8.3], [.65, 1.7, .5], 1, blue, 8, 6)
  ellipsoid([10, 25.1, 7], [2.2, .65, .5], 1, lilac, 10, 6)
  for (let side = 0; side < 2; side++) {
    const upper = 2 + side * 3, fore = upper + 1, paw = upper + 2
    ellipsoid([0, -3.8, 0], [4.4, 6.3, 4.4], upper, suit, 16, 10)
    ellipsoid([0, 0, 0], [3.9, 3.9, 3.9], fore, steel, 12, 8)
    ellipsoid([0, -3.1, 0], [3.8, 4.9, 3.8], fore, suit, 16, 10)
    ellipsoid([0, -.2, 0], [4, 1.2, 4], paw, lilac, 12, 6)
    ellipsoid([0, -2.7, 0], [4.2, 3.2, 3.1], paw, suit, 16, 10)
    ellipsoid([0, -2.5, 2.8], [1.6, 1.3, .5], paw, pad, 10, 6)
    for (const x of [-1.8, 0, 1.8]) ellipsoid([x, -4.1, 2.5], [.6, .65, .4], paw, pad, 8, 6)
    const thigh = 8 + side * 3, shin = thigh + 1, boot = thigh + 2
    ellipsoid([0, -3.5, 0], [4.5, 5.6, 4.5], thigh, suit, 16, 10)
    ellipsoid([0, -.2, 0], [4.2, 3, 4.2], shin, steel, 12, 8)
    ellipsoid([0, -3.1, 0], [4.2, 4.6, 4.1], shin, suit, 16, 10)
    box([0, -2.7, 1.3], proportions.boot, boot, suit, 1.7)
    box([0, -6.8, 1.4], [4.7, 1, 6.1], boot, steel, .7)
    box([0, -2.5, 7.3], [3.3, .7, .25], boot, blue, .3)
    ellipsoid([0, -7.9, 1.7], [1.8, .25, 2], boot, pad, 10, 6)
    for (const x of [-2.5, 0, 2.5]) ellipsoid([x, -7.9, 4.7], [.7, .25, .7], boot, pad, 8, 6)
  }
  return new Float32Array(vertices)
}

export function createCatRig() {
  const buffer = new Float32Array(boneCount * 16)
  const bones = Array.from({ length: boneCount }, (_, i) => buffer.subarray(i * 16, i * 16 + 16))
  const local = new Float32Array(16)
  const identity = quaternion()
  function place(index: number, parent: number | null, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    matrix(local, rx || ry || rz ? quaternion(rx, ry, rz) : identity, x, y, z, sx, sy, sz)
    if (parent === null) bones[index].set(local)
    else multiplyMatrix(bones[parent], local, bones[index])
  }
  const neutral = { swing: 25, bend: 15, wrist: -15, turn: 172, reach: 0 }
  return {
    buffer, bones,
    update(pose: CatPose, secondary = 0) {
      const breath = (pose.breath ?? 0) * .007
      place(0, null, 0, 0, 0, 0, 0, 0, 1, 1 + breath, 1 + breath)
      place(1, null)
      place(19, null)
      for (let side = 0; side < 2; side++) {
        const sign = side === 0 ? -1 : 1
        const arm = (side === 0 ? pose.left : pose.right) ?? neutral
        const upper = 2 + side * 3, fore = upper + 1, paw = upper + 2
        const sway = secondary * sign
        place(upper, null, sign * proportions.shoulder[0], proportions.shoulder[1], 0,
          radians(-arm.reach * .44 - 4), 0, radians(sign * (arm.swing + sway)))
        place(fore, upper, 0, -proportions.upperArm, 0, radians(-arm.reach * .56), 0, radians(sign * arm.bend))
        // The glove's roll reveals a genuine palm/back, with the asymmetry intact.
        place(paw, fore, 0, -proportions.forearm, 0, 0, radians(sign * arm.turn), radians(sign * arm.wrist))
        const thigh = 8 + side * 3, shin = thigh + 1, boot = thigh + 2
        const tuck = Math.abs(pose.legs?.[side] ?? 3)
        place(thigh, null, sign * proportions.hip[0], proportions.hip[1], proportions.hip[2],
          radians(-25 - tuck * .65 - secondary), 0, radians(sign * (7 + tuck * .4)))
        place(shin, thigh, 0, -proportions.thigh, 0, radians(48 + tuck * .65), 0, 0)
        place(boot, shin, 0, -proportions.shin, 0, radians(-7 - (pose.soles?.[side] ?? 0) * 19), 0, radians(sign * 3))
      }
      place(14, null, 3.416, 0, 0, 0, radians((pose.tail ?? 0) * 2 + secondary), 0)
      const lid = pose.lid === 'closed' || pose.lid === 'happy' ? .12 : pose.lid === 'half' ? .5 : 1
      place(15, 1, 0, 15.7, 10.6, 0, 0, 0, 1, lid, 1)
      place(16, 1, (pose.gaze?.[0] ?? 0) * .6, 15.7 + (pose.gaze?.[1] ?? 0) * -.4 * lid, 10.6, 0, 0, 0, 1, lid, 1)
      // Hidden exhaust has no fragments; firing uses the same pose value as thrust.
      for (const index of [17, 18]) place(index, null, 0, 0, 0, 0, 0, 0, pose.jet ? 1 : 0, pose.jet ? .7 + pose.jet * .15 : 0, pose.jet ? 1 : 0)
      return buffer
    },
  }
}
