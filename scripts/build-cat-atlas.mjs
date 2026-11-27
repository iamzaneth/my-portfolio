import sharp from 'sharp'
import { readFile, writeFile } from 'node:fs/promises'
import { poses, clips } from '../assets/source/mascot/poses.mjs'
import { createCatModel, createCatRig, vertexStride, proportions } from '../assets/source/mascot/character.ts'
import { matrix, quaternion } from '../src/features/mascot/spatialMath.ts'
import { locomotionPoses } from '../src/features/mascot/catLocomotion.ts'

const palette = JSON.parse(await readFile(new URL('../assets/source/mascot/palette.json', import.meta.url), 'utf8'))
const mesh = createCatModel(palette), rig = createCatRig()
const size = 96, columns = 8, frames = Object.keys(poses), rows = Math.ceil(frames.length / columns)
const width = size * columns, height = size * rows
const atlas = Buffer.alloc(width * height * 4)
const root = new Float32Array(16)
const projected = new Float32Array(mesh.length / vertexStride * 7)
const focal = size / (2 * Math.tan(26 * Math.PI / 360))
function render(pose, yaw = 0, pitch = 0) {
  rig.update(pose)
  matrix(root, quaternion(pitch, yaw, -.09), 0, 3, -200)
  for (let v = 0, p = 0; v < mesh.length; v += vertexStride, p += 7) {
    const bone = rig.bones[mesh[v + 15]]
    const transform = (offset, direction) => {
      const x = mesh[v + offset], y = mesh[v + offset + 1], z = mesh[v + offset + 2]
      const a = bone[0] * x + bone[4] * y + bone[8] * z + (direction ? 0 : bone[12])
      const b = bone[1] * x + bone[5] * y + bone[9] * z + (direction ? 0 : bone[13])
      const c = bone[2] * x + bone[6] * y + bone[10] * z + (direction ? 0 : bone[14])
      return [root[0] * a + root[4] * b + root[8] * c + (direction ? 0 : root[12]),
        root[1] * a + root[5] * b + root[9] * c + (direction ? 0 : root[13]),
        root[2] * a + root[6] * b + root[10] * c + (direction ? 0 : root[14])]
    }
    const point = transform(0, false), normal = transform(3, true)
    const length = Math.hypot(...normal) || 1
    const light = (normal[0] * -.38 + normal[1] * .63 + normal[2] * .67) / length
    const offset = mesh[v + 16] > .45 || light > .45 ? 12 : light > -.25 ? 9 : 6
    projected[p] = size / 2 + point[0] * focal / -point[2]
    projected[p + 1] = size / 2 - point[1] * focal / -point[2]
    projected[p + 2] = point[2]
    for (let k = 0; k < 3; k++) projected[p + 3 + k] = mesh[v + offset + k] * 255
    projected[p + 6] = Math.hypot(bone[0], bone[1], bone[2]) < .01 ? 0 : 1
  }
  const pixels = Buffer.alloc(size * size * 4), depth = new Float32Array(size * size).fill(-Infinity)
  const edge = (ax, ay, bx, by, x, y) => (x - ax) * (by - ay) - (y - ay) * (bx - ax)
  for (let a = 0; a < projected.length; a += 21) {
    const b = a + 7, c = a + 14
    if (!projected[a + 6]) continue
    const ax = projected[a], ay = projected[a + 1], bx = projected[b], by = projected[b + 1], cx = projected[c], cy = projected[c + 1]
    const area = edge(ax, ay, bx, by, cx, cy)
    if (Math.abs(area) < .00001) continue
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(size - 1, Math.ceil(Math.max(ax, bx, cx)))
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(size - 1, Math.ceil(Math.max(ay, by, cy)))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = edge(bx, by, cx, cy, x + .5, y + .5) / area, v = edge(cx, cy, ax, ay, x + .5, y + .5) / area, w = 1 - u - v
      if (u < 0 || v < 0 || w < 0) continue
      const z = projected[a + 2] * u + projected[b + 2] * v + projected[c + 2] * w, i = y * size + x
      if (z <= depth[i]) continue
      depth[i] = z
      // One palette color per native pixel, no antialiasing or ghosted limbs.
      for (let k = 0; k < 3; k++) pixels[i * 4 + k] = projected[a + 3 + k]
      pixels[i * 4 + 3] = 255
    }
  }
  const copy = Buffer.from(pixels)
  let visible = 0
  for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
    const i = (y * size + x) * 4
    if (copy[i + 3]) {
      visible++
      if (x < 3 || y < 3 || x > size - 4 || y > size - 4) throw new Error(`Canonical model clipped at ${x},${y}; yaw ${yaw}, pitch ${pitch}`)
    } else if ([-size, size, -1, 1].some(d => copy[i + d * 4 + 3])) {
      pixels[i] = 20; pixels[i + 1] = 27; pixels[i + 2] = 50; pixels[i + 3] = 255
    }
  }
  if (visible < (Math.abs(Math.sin(yaw)) > .7 ? 850 : 1300)) throw new Error(`Incomplete canonical character: ${visible} pixels at yaw ${yaw}`)
  return pixels
}
for (const [index, name] of frames.entries()) {
  const pixels = render(poses[name])
  for (let y = 0; y < size; y++) pixels.copy(atlas, ((Math.floor(index / columns) * size + y) * width + index % columns * size) * 4, y * size * 4, (y + 1) * size * 4)
}
for (const [name, sequence] of Object.entries(clips)) for (const [pose, duration] of sequence) {
  if (!(pose in poses) || duration <= 0) throw new Error(`Invalid clip ${name}`)
}
const reach = (proportions.upperArm + proportions.forearm + proportions.paw) / (proportions.torso[1] * 2)
if (reach < .6 || reach > .78) throw new Error('Arm reach no longer matches the compact torso')
for (const pose of Object.values(poses)) for (const arm of [pose.left, pose.right].filter(Boolean)) {
  for (const [key, min, max] of [['swing', 5, 118], ['bend', 4, 87], ['wrist', -34, 34], ['turn', -180, 180], ['reach', 0, 42]]) {
    if (arm[key] < min || arm[key] > max) throw new Error(`Joint limit exceeded: ${key}`)
  }
}
const png = await sharp(atlas, { raw: { width, height, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer()
const sequences = Object.entries(clips).map(([name, steps]) => `  ${name}: [${steps.map(([pose, duration]) => `[${frames.indexOf(pose)}, ${duration}]`).join(', ')}],`)
const metadata = `// Generated by scripts/build-cat-atlas.mjs from the canonical 3D model and gesture catalog.\nexport const catAtlas = { columns: ${columns}, rows: ${rows} } as const\nexport const catSprites = {\n${sequences.join('\n')}\n} as const\nexport const catPoses = ${JSON.stringify(Object.values(poses))} as const\nexport const catPalette = ${JSON.stringify(palette)} as const\n`
// Retain an inspectable turnaround: each row is a real pose, each column a view.
const views = [0, Math.PI / 4, Math.PI / 2, Math.PI * .75, Math.PI, -Math.PI * .75, -Math.PI / 2, -Math.PI / 4]
const reviewPoses = [locomotionPoses.relaxedFloat, poses.balanceTuck, poses.waveOut, poses.visorHold, poses.jetFire, poses.rest,
  locomotionPoses.anticipation, locomotionPoses.forwardReach, locomotionPoses.swimStroke, locomotionPoses.gentleKick, locomotionPoses.glide, locomotionPoses.recovery]
const turnaround = Buffer.alloc(size * views.length * size * reviewPoses.length * 4)
for (let row = 0; row < reviewPoses.length; row++) for (let column = 0; column < views.length; column++) {
  const pixels = render(reviewPoses[row], views[column], row === 1 ? .22 : 0)
  for (let y = 0; y < size; y++) pixels.copy(turnaround, ((row * size + y) * size * views.length + column * size) * 4, y * size * 4, (y + 1) * size * 4)
}
const review = await sharp(turnaround, { raw: { width: size * views.length, height: size * reviewPoses.length, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer()
for (const [relative, data] of [
  ['src/features/mascot/astronaut-atlas.png', png], ['src/features/mascot/catSprites.ts', Buffer.from(metadata)],
  ['assets/source/mascot/turnaround.png', review],
]) {
  const path = new URL('../' + relative, import.meta.url)
  if (process.argv.includes('--check')) {
    const actual = await readFile(path)
    if (!data.equals(relative.endsWith('.ts') ? Buffer.from(actual.toString().replaceAll('\r\n', '\n')) : actual)) throw new Error(`${relative} is stale. Run pnpm assets:cat`)
  } else await writeFile(path, data)
}
console.log(`Validated ${frames.length} canonical 3D poses, ${sequences.length} unchanged clips, ${mesh.length / vertexStride / 3} triangles. Atlas ${png.length} bytes; turnaround ${review.length} bytes.`)
