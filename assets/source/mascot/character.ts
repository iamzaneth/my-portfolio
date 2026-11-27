import { matrix, multiplyMatrix, quaternion, radians } from '../../../src/features/mascot/spatialMath.ts'

export type ArmPose = { swing: number; bend: number; wrist: number; turn: number; reach: number }
export type LegPose = { lift: number; bend: number; splay: number; turn: number; ankle: number }
export type CatPose = { breath?: number; lid?: string; gaze?: readonly number[]; left?: ArmPose; right?: ArmPose;
  legs?: readonly number[]; soles?: readonly number[]; smile?: boolean; jet?: number; eyeOpen?: number;
  body?: readonly number[]; head?: readonly number[]; leftLeg?: LegPose; rightLeg?: LegPose }

// All measurements are model units, shared by the offline renderer and GPU rig.
// +Y is up; +Z is the face. Exactly two fixed-length arm/leg chains.
export const proportions = {
  helmet: [20.9, 16.1, 14.6], head: [14.1, 10.8, 8.1], torso: [17.2, 13.1, 10.3],
  shoulder: [15.1, -3.8, 0], hip: [7.9, -18.5, -.5],
  upperArm: 7.5, forearm: 6, paw: 5.2, thigh: 6.8, shin: 5.9, boot: [4.7, 4.4, 5.7],
} as const
export const boneCount = 19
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
    const width = bone === 1 || bone === 14 || bone === 15 ? 1.35 : bone === 0 || bone === 18 || bone === 16 || bone === 17 ? 1.28 : 1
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
    else if (maximum < 5 && typeof color !== 'function') { segments = Math.min(segments, 12); rings = Math.min(rings, 8) }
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
  ellipsoid([0, -12.5, 5.7], [10.6, 7.6, 5.6], 0, muzzle)
  ellipsoid([0, -20, 0], [10.8, 2.3, 8.6], 0, steel)
  ellipsoid([0, -.8, 0], [10.8, 2.4, 9], 0, steel)
  ellipsoid([0, .4, .2], [11, 1, 9.1], 0, lilac)
  // Overlapping pressure seal keeps the turning helmet visibly connected to
  // the collar, including pitched sleep and three-quarter reach poses.
  ellipsoid([0, 1.2, 0], [7.4, 3.5, 7.4], 0, steel, 16, 8)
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
  box([0, -9, -11.2], [9.6, 10.7, 4.9], 18, steel, 2)
  box([0, -8.8, -15.8], [7.4, 8.5, .6], 18, suit, 1)
  box([0, -7.5, -16.5], [4.6, .7, .25], 18, blue, .25)
  box([0, -10.5, -16.5], [4.6, .5, .25], 18, lilac, .25)
  for (const side of [-1, 1]) {
    ellipsoid([side * 8.5, -12, -12], [3.3, 9.4, 3.8], 18, suit, 12, 8)
    ellipsoid([side * 8.5, -21, -12], [3.2, 2.3, 3.4], 18, steel, 12, 6)
    const exhaust = side < 0 ? 16 : 17
    ellipsoid([side * 8.5, -26.7, -12], [1.9, 6, 2], exhaust, lilac, 10, 6)
    ellipsoid([side * 8.5, -24.8, -12], [.9, 3.7, 1], exhaust, glint, 10, 6)
  }
  ellipsoid([0, 15, 0], [15, 15.6, 14], 1, visor, 28, 18, (_x, _y, z) => z < .22)
  ellipsoid([0, 15, 0], [proportions.helmet[0] / 1.35, proportions.helmet[1], proportions.helmet[2]], 1, (x, _y, z) => z < -.65 && Math.abs(x) < .12 ? lilac : shell, 28, 18, (_x, _y, z) => z < .26)
  // Ring around the open forward hemisphere.
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * Math.PI * 2
    ellipsoid([Math.cos(a) * 14.8, 15 + Math.sin(a) * 15.3, 4.3], [1.05, 1.05, 1.4], 1, i < 32 ? shell : steel, 6, 4)
  }
  ellipsoid([0, 14.3, 3.1], [proportions.head[0] / 1.35, proportions.head[1], proportions.head[2]], 1, fur, 24, 16)
  ear(-1); ear(1)
  ellipsoid([-4, 10.1, 9], [5.1, 3.7, 2.4], 1, muzzle, 16, 10)
  ellipsoid([4, 10.1, 9], [5.1, 3.7, 2.4], 1, muzzle, 16, 10)
  ellipsoid([0, 11.3, 11.3], [1.7, 1, .65], 1, pink, 10, 6)
  box([0, 9.9, 11.5], [.35, .65, .2], 1, ink, .15)
  for (const side of [-1, 1]) {
    ellipsoid([side * 4.5, 0, 0], [2.4, 2.7, .8], 14, gold, 12, 8)
    ellipsoid([side * 4.5, 0, .75], [.65, 2.1, .35], 15, ink, 8, 6)
    ellipsoid([side * 4.5 - .7, 1, .9], [.6, .6, .25], 15, glint, 8, 6)
    box([side * 15, 13, .5], [1.4, 3.5, 3.4], 1, steel)
    box([side * 16.4, 14, 1.4], [.35, 1.5, 1], 1, side < 0 ? blue : lilac, .2)
  }
  // Small glass reflections sit on the actual helmet volume.
  ellipsoid([-10.6, 23.4, 8], [1, 3.1, .65], 1, glint, 10, 8)
  ellipsoid([-13.6, 19.4, 8.3], [.65, 1.7, .5], 1, blue, 8, 6)
  ellipsoid([10, 25.1, 7], [2.2, .65, .5], 1, lilac, 10, 6)

  const gloveRadii = [4.2, 3.2, 3.1] as const
  const fingerPadCenters = [-2, 0, 2]
  function gloveMaterial(x: number, y: number, z: number) {
    // Color the curved glove surface on the inward-facing side of each wrist.
    if (z < .5) return suit
    const across = x * gloveRadii[0], along = y * gloveRadii[1]
    const palmPad = (across / 1.9) ** 2 + ((along - .4) / 1.2) ** 2 < 1
    const fingerRow = ((along + 1.5) / .64) ** 2
    const fingerPad = fingerPadCenters.some(center => ((across - center) / .74) ** 2 + fingerRow < 1)
    return palmPad || fingerPad ? pad : suit
  }

  for (let side = 0; side < 2; side++) {
    const upper = 2 + side * 3, fore = upper + 1, paw = upper + 2
    ellipsoid([0, -3.5, 0], [4.4, 5.7, 4.4], upper, suit, 16, 10)
    ellipsoid([0, 0, 0], [3.9, 3.9, 3.9], fore, steel, 12, 8)
    ellipsoid([0, -2.8, 0], [3.8, 4.4, 3.8], fore, suit, 16, 10)
    ellipsoid([0, -.2, 0], [4, 1.2, 4], paw, lilac, 12, 6)
    ellipsoid([0, -2.7, 0], gloveRadii, paw, gloveMaterial, 40, 20)
    const thigh = 8 + side * 3, shin = thigh + 1, boot = thigh + 2
    ellipsoid([0, -3.1, 0], [4.6, 5.1, 4.5], thigh, suit, 16, 10)
    ellipsoid([0, -.2, 0], [4.2, 3, 4.2], shin, steel, 12, 8)
    ellipsoid([0, -2.7, 0], [4.2, 4.2, 4.1], shin, suit, 16, 10)
    box([0, -2.7, 1.3], proportions.boot, boot, suit, 1.7)
    box([0, -6.5, 1.4], [4.7, 1, 5.8], boot, steel, .7)
    box([0, -2.5, 7], [3.3, .7, .25], boot, blue, .3)
    ellipsoid([0, -7.6, 1.7], [1.8, .25, 2], boot, pad, 10, 6)
    for (const x of [-2.5, 0, 2.5]) ellipsoid([x, -7.6, 4.7], [.7, .25, .7], boot, pad, 8, 6)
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
    update(pose: CatPose) {
      const breath = (pose.breath ?? 0) * .007
      // The torso carries every joint, and the head pivots at the collar.
      // Breathing never stretches bone lengths.
      place(0, null, 0, 0, 0, radians(pose.body?.[0] ?? 0), radians(pose.body?.[1] ?? 0), radians(pose.body?.[2] ?? 0))
      place(1, 0, 0, .4, 0, radians(pose.head?.[0] ?? 0), radians(pose.head?.[1] ?? 0), radians(pose.head?.[2] ?? 0))
      // Geometry is authored in canonical model coordinates, so move the pivot
      // back after rotating around the collar.
      for (let row = 0; row < 3; row++) bones[1][12 + row] -= bones[1][4 + row] * .4
      place(18, 0)
      for (let side = 0; side < 2; side++) {
        const sign = side === 0 ? -1 : 1
        const arm = (side === 0 ? pose.left : pose.right) ?? neutral
        const upper = 2 + side * 3, fore = upper + 1, paw = upper + 2
        place(upper, 0, sign * proportions.shoulder[0], proportions.shoulder[1], 0,
          radians(-arm.reach * .44 - 4), 0, radians(sign * arm.swing))
        place(fore, upper, 0, -proportions.upperArm, 0, radians(-arm.reach * .56), 0, radians(sign * arm.bend))
        // The glove's roll reveals a genuine palm/back, with the asymmetry intact.
        place(paw, fore, 0, -proportions.forearm, 0, 0, radians(sign * arm.turn), radians(sign * arm.wrist))
        const thigh = 8 + side * 3, shin = thigh + 1, boot = thigh + 2
        const tuck = Math.abs(pose.legs?.[side] ?? 3)
        const leg = side === 0 ? pose.leftLeg : pose.rightLeg
        place(thigh, 0, sign * proportions.hip[0], proportions.hip[1], proportions.hip[2],
          radians(leg?.lift ?? -25 - tuck * .65), radians(sign * (leg?.turn ?? 0)), radians(sign * (leg?.splay ?? 7 + tuck * .4)))
        place(shin, thigh, 0, -proportions.thigh, 0, radians(leg?.bend ?? 48 + tuck * .65), 0, 0)
        place(boot, shin, 0, -proportions.shin, 0, radians(leg?.ankle ?? -7 - (pose.soles?.[side] ?? 0) * 19), 0, radians(sign * 3))
      }
      const lid = pose.eyeOpen ?? (pose.lid === 'closed' || pose.lid === 'happy' ? .12 : pose.lid === 'half' ? .5 : 1)
      place(14, 1, 0, 15.7 + breath * 4, 10.6, 0, 0, 0, 1, lid, 1)
      place(15, 1, (pose.gaze?.[0] ?? 0) * .6, 15.7 + breath * 4 + (pose.gaze?.[1] ?? 0) * -.4 * lid, 10.6, 0, 0, 0, 1, lid, 1)
      // Hidden exhaust has no fragments; firing uses the same pose value as thrust.
      const flame = Math.min(1, (pose.jet ?? 0) * 2)
      for (let index = 16; index <= 17; index++) place(index, 0, 0, 0, 0, 0, 0, 0, flame, flame ? .55 + (pose.jet ?? 0) * .15 : 0, flame)
      return buffer
    },
  }
}
