import sharp from 'sharp'
import { readFile, writeFile } from 'node:fs/promises'

const manifest = JSON.parse(await readFile(new URL('../assets/source/mascot/manifest.json', import.meta.url), 'utf8'))
const fur = manifest.palette
const size = 96
const columns = 8
const poses = {
  neutral: {},
  inhale: { breath: 1 },
  fullBreath: { breath: 2 },
  halfBlink: { lid: 'half' },
  shutEyes: { lid: 'closed' },
  glanceLeft: { gaze: [-1, 0] },
  glanceRight: { gaze: [1, 0] },
  glanceUp: { gaze: [0, -1] },
  curious: { gaze: [-1, -1], hand: [72, 59], breath: 1 },
  anticipate: { hand: [70, 63] },
  lift: { hand: [77, 50] },
  pawUp: { hand: [80, 40], smile: true },
  waveOut: { hand: [83, 34], smile: true },
  waveIn: { hand: [77, 33], smile: true },
  balanceStart: { hand: [73, 59], boots: [-2, 1], tail: -1 },
  balanceOut: { hand: [77, 57], boots: [-3, 0], tail: -2 },
  balanceTuck: { hand: [74, 62], boots: [-1, -2], tail: 0 },
  visorReach: { hand: [76, 48], gaze: [1, 0] },
  visorTap: { hand: [72, 40], gaze: [1, -1] },
  visorHold: { hand: [71, 39], gaze: [1, -1] },
  jetReady: { hand: [72, 62], boots: [-2, 1], tail: -1 },
  jetFire: { hand: [74, 59], boots: [-3, 0], tail: -2, jet: 2 },
  jetFade: { hand: [74, 58], boots: [-2, 0], tail: -1, jet: 1 },
  drowsy: { hand: [71, 62], lid: 'half' },
  doze: { hand: [70, 63], lid: 'closed' },
  rest: { hand: [70, 64], lid: 'closed', leftPaw: 1 },
  restInhale: { hand: [70, 64], lid: 'closed', leftPaw: 1, breath: 1 },
}
const clips = {
  idle: [['neutral', 650], ['inhale', 530], ['fullBreath', 740], ['inhale', 550], ['neutral', 1450]],
  blink: [['halfBlink', 55], ['shutEyes', 85], ['halfBlink', 55], ['neutral', 65]],
  doubleBlink: [['halfBlink', 55], ['shutEyes', 75], ['halfBlink', 50], ['neutral', 140], ['halfBlink', 50], ['shutEyes', 80], ['halfBlink', 55], ['neutral', 65]],
  wave: [['neutral', 90], ['anticipate', 105], ['lift', 115], ['pawUp', 95], ['waveOut', 155], ['waveIn', 125], ['waveOut', 130], ['waveIn', 115], ['waveOut', 140], ['pawUp', 100], ['lift', 110], ['anticipate', 100], ['neutral', 100]],
  lookAround: [['neutral', 80], ['glanceLeft', 310], ['glanceUp', 260], ['neutral', 90], ['glanceRight', 340], ['neutral', 140]],
  zeroGAdjustment: [['neutral', 95], ['balanceStart', 120], ['balanceOut', 260], ['balanceStart', 105], ['balanceTuck', 190], ['jetReady', 140], ['neutral', 100]],
  helmetAdjustment: [['neutral', 85], ['lift', 105], ['visorReach', 125], ['visorTap', 210], ['visorHold', 180], ['visorTap', 110], ['visorReach', 90], ['lift', 105], ['neutral', 100]],
  jetpackCorrection: [['neutral', 90], ['jetReady', 160], ['jetFire', 105], ['jetFade', 125], ['balanceStart', 180], ['neutral', 100]],
  curious: [['neutral', 60], ['glanceUp', 125], ['curious', 535], ['glanceLeft', 130], ['neutral', 100]],
  fallingAsleep: [['neutral', 140], ['drowsy', 270], ['doze', 250], ['rest', 240]],
  sleeping: [['rest', 1450], ['restInhale', 1350], ['rest', 1150]],
  waking: [['rest', 90], ['doze', 85], ['drowsy', 110], ['neutral', 100]],
}
const frames = Object.keys(poses)
const rows = Math.ceil(frames.length / columns)
const width = size * columns
const height = size * rows
const pixels = Buffer.alloc(width * height * 4)
const ink = '#141b32'
const steel = '#47567f'
const silver = '#a6b6d5'
const white = '#e6efff'
const lilac = '#a391f3'
const blue = '#68a9ef'
const glint = '#fcf8ff'
const suitPalette = [ink, steel, silver, white, lilac, blue, glint, '#27375f', '#5c58a2', '#29385a', '#40527d',
  '#6876a8', '#131824', '#a8c7f2', '#83ace4', '#c4c2fe']
const colors = new Map([...Object.values(fur), ...suitPalette].map(color => [color, Buffer.from(color.slice(1) + 'ff', 'hex')]))

function draw(index, { breath = 0, lid, gaze = [0, 0], hand = [72, 61], leftPaw = 0, boots = [-1, 2], tail = 0, smile, jet }) {
  const column = index % columns
  const row = Math.floor(index / columns)

  function pixel(x, y, color) {
    if (x < 0 || y < 0 || x >= size || y >= size) throw new Error('Pixel outside its atlas cell')
    const swatch = colors.get(color)
    if (!swatch) throw new Error(`Color outside the master palette: ${color}`)
    swatch.copy(pixels, ((row * size + y) * width + column * size + x) * 4)
  }

  function rect(x, y, w, h, color) {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) pixel(x + dx, y + dy, color)
  }

  function line(x1, y1, x2, y2, color, weight = 1) {
    const steps = Math.max(1, Math.abs(x2 - x1), Math.abs(y2 - y1))
    for (let n = 0; n <= steps; n++) rect(Math.round(x1 + (x2 - x1) * n / steps), Math.round(y1 + (y2 - y1) * n / steps), weight, weight, color)
  }

  function polygon(points, color, edge) {
    const xs = points.map(([x]) => x)
    const ys = points.map(([, y]) => y)
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
        let inside = false
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [ax, ay] = points[i]
          const [bx, by] = points[j]
          if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside
        }
        if (inside) pixel(x, y, color)
      }
    }
    if (edge) points.forEach(([x, y], i) => line(x, y, ...points[(i + 1) % points.length], edge))
  }

  // Backpack and the angular tail sit behind the pressure suit.
  if (jet) {
    polygon([[69,72],[74,72],[74,77],[71,81+jet],[69,78]], lilac)
    line(71, 75, 71, 79 + jet, glint, 2)
    pixel(73, 83 + jet, blue)
  }
  polygon([[52,42],[69,43],[75,49],[76,69],[72,75],[58,76],[50,65]], steel, ink)
  polygon([[63,46],[69,46],[73,50],[74,67],[70,72],[64,72]], silver, ink)
  rect(67, 51, 5, 13, steel)
  rect(70, 52, 2, 8, blue)
  rect(71, 66, 2, 2, lilac)
  polygon([[67,70],[82,69],[84,65],[76,62],[76,57],[91,52+tail],[93,58+tail],[84,61],[90,65],[88,73],[80,77],[70,78]], fur.shadow, ink)
  line(78, 58, 90, 54 + tail, fur.fur, 2)
  line(80, 74, 87, 69, fur.edge)

  // Two articulated boots share the same seam and sole geometry across clips.
  for (const [x, shift] of [[31, boots[0]], [49, boots[1]]]) {
    polygon([[x,67],[x+13,66],[x+15,73],[x+13,80+shift],[x+16,84+shift],[x+14,89+shift],[x-2,89+shift],[x-5,85+shift],[x-3,81+shift]], silver, ink)
    polygon([[x+1,72],[x+11,70],[x+10,81+shift],[x+13,84+shift],[x,84+shift],[x-2,82+shift]], white)
    line(x - 3, 86 + shift, x + 13, 86 + shift, steel, 2)
    line(x, 80 + shift, x + 9, 80 + shift, blue)
    rect(x + 2, 74 + shift, 4, 2, glint)
  }

  polygon([[35,45],[57,44],[64,51-breath],[66,66],[62,74],[54,77],[38,76],[30,71],[29,53-breath]], silver, ink)
  polygon([[35,49],[55,47],[60,51],[61,63],[56,71],[39,71],[33,66],[33,53-breath]], white)
  polygon([[33,67],[39,71],[56,71],[62,66],[62,73],[54,76],[39,76],[33,72]], steel)
  line(36, 71, 58, 71, lilac, 2)
  rect(37, 52, 11, 7, steel)
  rect(38, 53, 9, 5, '#27375f')
  rect(39, 54, 3, 3, blue)
  rect(43, 54, 1, 3, lilac)
  rect(45, 54, 1, 2, glint)
  rect(51, 53, 7, 8, '#5c58a2')
  line(52, 54, 56, 54, glint)
  line(56, 54, 52, 59, glint)
  line(52, 59, 56, 59, glint)
  line(41, 64, 53, 64, silver)
  rect(44, 66, 6, 3, steel)
  rect(46, 66, 2, 2, blue)

  // Arms hinge from the same shoulders. Each pose draws exactly one glove per arm.
  const pawY = leftPaw - Math.floor(breath / 2)
  polygon([[31,47],[26,48-breath],[20,55-breath],[18,63+pawY],[20,69+pawY],[25,71+pawY],[31,67+pawY],[33,58]], silver, ink)
  line(27, 50-breath, 21, 57-breath, white, 2)
  line(20, 63+pawY, 28, 66+pawY, steel, 2)
  rect(21, 66+pawY, 4, 2, lilac)
  const [hx, handY] = hand
  const hy = handY - Math.floor(breath / 2)
  if (hy < 55) {
    const elbowX = Math.max(73, hx-3)
    polygon([[60,48],[66,49],[elbowX-3,50],[hx-4,hy+3],[hx-4,hy-2],[hx-1,hy-4],[hx+3,hy-4],[hx+5,hy-1],[hx+5,hy+4],[elbowX+3,56],[elbowX-2,60],[61,60]], silver, ink)
    line(elbowX-2, 54, hx+1, hy+4, steel, 2)
  } else {
    polygon([[60,48],[66,49-breath],[69,55],[hx+4,hy-3],[hx+4,hy+3],[hx,hy+6],[hx-5,hy+4],[hx-5,hy],[61,60]], silver, ink)
  }
  line(63, 51-breath, 66, 55, white, 2)
  rect(hx - 3, hy - 1, 6, 5, white)
  line(hx - 3, hy + 3, hx + 2, hy + 3, steel)
  rect(hx, hy, 2, 2, lilac)

  // Helmet seal, titanium shell, blue-tinted faceplate and specular pixels.
  polygon([[33,40],[61,40],[65,46],[61,51],[34,51],[28,46]], steel, ink)
  line(33, 49, 60, 49, lilac, 2)
  polygon([[31,7],[56,6],[67,10],[73,18],[76,29],[72,40],[63,47],[32,48],[21,42],[16,33],[17,19],[23,11]], silver, ink)
  polygon([[29,9],[54,8],[66,12],[71,20],[74,28],[72,33],[65,42],[58,45],[33,45],[24,40],[19,32],[20,20],[24,13]], white)
  polygon([[29,14],[55,12],[65,16],[69,23],[70,33],[64,40],[57,43],[33,43],[25,39],[22,32],[23,22]], '#29385a', ink)
  polygon([[30,16],[54,14],[64,18],[67,24],[67,32],[61,39],[54,41],[34,42],[27,37],[25,32],[26,23]], '#40527d')
  line(25, 33, 30, 39, '#6876a8')
  line(58, 42, 67, 36, blue)
  rect(16, 29, 5, 9, steel)
  rect(17, 30, 2, 4, blue)
  rect(71, 27, 6, 10, steel)
  rect(73, 28, 2, 4, lilac)

  // The original tuxedo palette, white muzzle, pink ears and amber eyes.
  polygon([[30,31],[30,24],[32,17],[35,18],[40,23],[51,23],[57,17],[60,17],[62,27],[63,34],[58,39],[49,42],[40,41],[33,38]], fur.ink, '#131824')
  polygon([[32,23],[33,18],[37,23],[34,26]], fur.ear)
  polygon([[54,23],[58,18],[60,24],[58,26]], fur.ear)
  polygon([[33,29],[37,25],[53,24],[60,29],[59,35],[54,39],[42,40],[36,37],[33,34]], fur.coat)
  line(34, 28, 38, 25, fur.edge)
  line(52, 25, 57, 27, fur.fur)
  polygon([[44,32],[48,32],[49,35],[54,34],[58,36],[54,39],[48,41],[41,40],[37,37],[40,34],[44,35]], fur.whiteMid)
  rect(43, 36, 8, 3, fur.white)
  rect(45, 35, 3, 2, fur.nose)
  rect(46, 37, 1, 1, fur.ink)
  if (smile) rect(45, 39, 3, 1, fur.ear)
  for (const x of [37, 52]) {
    if (lid === 'closed') line(x, 31, x + 4, 31, fur.gold)
    else if (lid === 'half') {
      rect(x, 30, 5, 2, fur.goldShadow)
      rect(x + 1, 30, 3, 1, fur.iris)
    } else {
      rect(x, 28, 5, 5, fur.goldShadow)
      rect(x + 1, 28, 3, 4, fur.iris)
      rect(x + 2 + gaze[0], 29 + gaze[1], 1, 3, fur.ink)
      pixel(x + (gaze[0] < 0 ? 2 : 1), 28, fur.glint)
    }
  }
  pixel(38, 36, fur.silver)
  pixel(55, 36, fur.silver)
  line(26, 23, 30, 19, '#a8c7f2')
  line(26, 24, 26, 28, '#83ace4')
  line(31, 10, 41, 9, glint)
  line(61, 12, 67, 15, '#c4c2fe')

}

frames.forEach((name, index) => draw(index, poses[name]))
const palette = new Set(['#00000000', ...[...colors.values()].map(color => '#' + color.toString('hex'))])
const png = await sharp(pixels, { raw: { width, height, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer()
const rgba = await sharp(png).ensureAlpha().raw().toBuffer()
if (!rgba.equals(pixels)) throw new Error('Atlas must preserve the original RGBA pixels.')
function at(index, x, y) {
  const offset = ((Math.floor(index / columns) * size + y) * width + index % columns * size + x) * 4
  return '#' + rgba.subarray(offset, offset + 4).toString('hex')
}
const inEye = (x, y) => y >= 28 && y <= 32 && ((x >= 37 && x <= 41) || (x >= 52 && x <= 56))
const inSmile = (x, y) => y === 39 && x >= 45 && x <= 47
frames.forEach((name, index) => {
  let visible = 0
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const value = at(index, x, y)
    if (!palette.has(value)) throw new Error(`Unexpected palette or alpha in ${name}`)
    if (y <= 41 && !inEye(x, y) && !inSmile(x, y)) {
      const master = at(0, x, y)
      if (master !== '#00000000' && master !== value) throw new Error(`Changed visor or facial markings in ${name} at ${x},${y}`)
    }
    if (value === '#00000000') continue
    visible++
    if (x < 2 || y < 2 || x >= size - 2 || y >= size - 2) throw new Error(`Clipped atlas frame: ${name}`)
  }
  if (visible < 1800) throw new Error(`Incomplete sprite frame: ${name}`)
  for (const [x, y] of [[56, 6], [33, 10], [47, 17], [45, 36], [36, 48], [44, 67]]) {
    if (at(index, x, y) !== at(0, x, y)) throw new Error(`Changed helmet, muzzle, or suit registration in ${name}`)
  }
  if (/^(halfBlink|shutEyes|glance)/.test(name)) {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (inEye(x, y)) continue
      if (at(index, x, y) !== at(0, x, y)) throw new Error(`Eye pose changes unrelated pixels: ${name}`)
    }
  }
})

const sequences = Object.entries(clips).map(([clip, sequence]) => {
  const encoded = sequence.map(([pose, duration]) => {
    const index = frames.indexOf(pose)
    if (index < 0 || duration <= 0) throw new Error(`Invalid frame in ${clip}`)
    return `[${index}, ${duration}]`
  })
  return `  ${clip}: [${encoded.join(', ')}],`
})
for (const [name, sequence] of Object.entries(clips)) {
  const first = sequence[0][0]
  const last = sequence.at(-1)[0]
  const expectedStart = name === 'sleeping' || name === 'waking' ? 'rest' : /^(?:double)?blink$/i.test(name) ? 'halfBlink' : 'neutral'
  const expectedEnd = name === 'sleeping' || name === 'fallingAsleep' ? 'rest' : 'neutral'
  if (first !== expectedStart || last !== expectedEnd) throw new Error(`Incompatible sequence endpoints in ${name}`)
}

const assets = [
  [new URL('../src/features/mascot/astronaut-atlas.png', import.meta.url), png],
  [new URL('../src/features/mascot/catSprites.ts', import.meta.url), Buffer.from(
    `// Generated by scripts/build-cat-atlas.mjs.\nexport const catAtlas = { columns: ${columns}, rows: ${rows} } as const\n` +
    `export const catSprites = {\n${sequences.join('\n')}\n} as const\n`,
  )],
]
for (const [path, contents] of assets) {
  if (process.argv.includes('--check')) {
    const actual = await readFile(path)
    const matches = path.pathname.endsWith('.ts')
      ? contents.toString() === actual.toString().replaceAll('\r\n', '\n')
      : contents.equals(actual)
    if (!matches) throw new Error(path.pathname + ' is stale. Run pnpm assets:cat.')
  } else await writeFile(path, contents)
}
console.log(`Validated ${frames.length} native ${size}×${size} poses and ${sequences.length} sequences. Atlas ${width}×${height}, ${png.length} bytes.`)
