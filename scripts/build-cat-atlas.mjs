import sharp from 'sharp'
import { readFile, writeFile } from 'node:fs/promises'

const fur = JSON.parse(await readFile(new URL('../assets/source/mascot/palette.json', import.meta.url), 'utf8'))
const size = 96
const columns = 8
// All poses share these anchors and dimensions on the native pixel grid.
const model = {
  arm: {
    upper: 8, forearm: 6.5, upperWidth: 9.25, forearmWidth: 8.25,
    shoulderRadius: 4.6, elbowRadius: 4.1, cuffWidth: 8, cuffLength: 2.4,
    pawWidth: 9, pawLength: 6.5, shoulderLimits: [5, 118], elbowLimits: [4, 87], wristLimits: [-34, 34],
  },
  shoulders: [[30, 52], [65, 52]],
  hips: [[35, 67], [56, 67]],
  bootTip: 18,
  leg: [[-6,0],[6,-1],[8,4],[8,8],[10,11],[10,14],[8,17],[4,18],[-5,18],[-9,16],[-10,14],[-10,11],[-7,8]],
  bootPanel: [[-4,3],[5,2],[6,9],[8,12],[7,14],[4,16],[-5,16],[-8,14],[-8,12],[-6,9]],
  bootSole: [[-8,13],[-5,10],[5,10],[9,13],[9,15],[6,18],[-5,18],[-8,16]],
  backpack: [[52,42],[68,42],[73,44],[77,48],[78,64],[77,70],[73,75],[59,76],[51,68]],
  tail: [[65,68],[73,69],[79,68],[82,65],[79,63],[75,62],[74,59],[77,56],[87,52],[91,51],
    [93,53],[93,56],[91,58],[86,60],[89,62],[91,65],[90,70],[87,74],[82,77],[75,79],[66,79]],
  torso: [[34,45],[57,44],[62,46],[66,49],[69,55],[69,64],[67,69],[63,73],[57,76],[39,76],
    [33,74],[28,70],[26,65],[26,57],[28,51],[31,47]],
  helmet: [[31,7],[56,6],[65,8],[71,13],[75,20],[77,27],[77,33],[74,39],[69,44],[61,48],
    [34,48],[26,46],[20,42],[16,36],[15,29],[16,22],[20,15],[24,10]],
  head: [[28,30],[29,24],[31,17],[35,18],[40,23],[51,23],[57,17],[61,17],[64,26],[65,32],
    [64,36],[60,40],[55,42],[48,44],[41,43],[35,41],[31,38],[29,35]],
}
const neutralLegs = [-3, 3]
const arm = (swing, bend, wrist, turn = 172, reach = 0) => ({ swing, bend, wrist, turn, reach })
const neutralLeft = arm(25, 15, -15)
const neutralRight = arm(25, 13, -16)
// A roll selects the visible mitten surface. Signed palm turns mirror the
// thumb and the visible strip of padding without mirroring the character.
const pawViews = {
  palm: { width: 1, offset: 0, toes: [-2.2, 0, 2.2], toeY: 4.55, pad: 0 },
  quarterPalm: { width: .83, offset: .48, toes: [-1.3, .85], toeY: 4.4, pad: -.5 },
  side: { width: .63, offset: .52, toes: [] },
  quarterBack: { width: .83, offset: .46, toes: [] },
  back: { width: 1, offset: 0, toes: [] },
  curled: { width: .9, offset: 0, toes: [] },
}
function pawView(turn, flex) {
  const facing = Math.abs(turn)
  if (facing <= 28) return pawViews.palm
  if (facing <= 67) return pawViews.quarterPalm
  if (facing <= 111) return pawViews.side
  if (facing <= 155) return pawViews.quarterBack
  return flex < -22 ? pawViews.curled : pawViews.back
}

const poses = {
  neutral: {},
  inhale: { breath: 1, right: arm(26, 14, -17) },
  fullBreath: { breath: 2, left: arm(26, 16, -18), right: arm(26, 15, -19) },
  halfBlink: { lid: 'half' },
  shutEyes: { lid: 'closed' },
  glanceLeft: { gaze: [-1, 0] },
  glanceRight: { gaze: [1, 0] },
  glanceUp: { gaze: [0, -1] },
  curious: { gaze: [-1, -1], right: arm(39, 30, -26, 119, 32), left: arm(16, 17, -20), breath: 1 },
  waveReady: { right: arm(15, 25, -18, 145) },
  waveLift: { right: arm(77, 25, -21, 112, 14) },
  waveOpen: { right: arm(104, 53, -17, 31, 9), smile: true },
  waveOut: { right: arm(105, 42, -20, 9, 6), smile: true },
  waveIn: { right: arm(105, 58, 11, -20, 9), smile: true },
  leftReady: { left: arm(11, 25, -20, -151), right: arm(24, 15, -19) },
  leftLift: { left: arm(75, 27, -29, -115, 15) },
  leftOpen: { left: arm(103, 54, -10, -39, 11) },
  leftOut: { left: arm(102, 43, -24, -12, 8) },
  leftIn: { left: arm(108, 57, 10, 13, 10), smile: true },
  balanceStart: { right: arm(45, 23, -12, 95, 26), left: arm(15, 15, -16), legs: [-9, 6], tail: -1 },
  balanceOut: { right: arm(69, 31, -23, 17, 38), left: arm(20, 29, -30, -156), legs: [-10, 13], soles: [0, 1], tail: -2 },
  balanceTuck: { right: arm(29, 38, -21, 117, 24), left: arm(39, 22, -20, -119, 9), legs: [-4, 8], soles: [0, .6], tail: -1 },
  visorReach: { right: arm(101, 48, 4, 128, 10), gaze: [1, 0] },
  visorTap: { right: arm(109, 66, 12, 139, 0), gaze: [1, -1] },
  visorHold: { right: arm(110, 70, 17, 153, 0), gaze: [1, -1] },
  happyReady: { left: arm(42, 19, -15, -120, 16), right: arm(52, 21, -19, 107, 22) },
  happyRise: { left: arm(80, 24, -19, -76, 30), right: arm(94, 32, -13, 37, 26), smile: true },
  happy: { left: arm(96, 42, -19, -11, 25), right: arm(102, 45, -11, 11, 24), smile: true, lid: 'happy', legs: [-9, 10] },
  jetReady: { right: arm(28, 18, -19), left: arm(30, 18, -15, -147), legs: [-9, 8], tail: -1 },
  jetFire: { right: arm(45, 23, -25, 127, 25), left: arm(49, 13, -17, -110, 13), legs: [-15, 12], tail: -2, jet: 2 },
  jetFade: { right: arm(36, 21, -17, 138, 16), left: arm(39, 16, -10, -130), legs: [-10, 8], tail: -1, jet: 1 },
  drowsy: { right: arm(19, 17, -22), lid: 'half' },
  doze: { right: arm(16, 22, -24), left: arm(17, 22, -23), lid: 'closed' },
  rest: { right: arm(16, 27, -29), left: arm(18, 24, -28), lid: 'closed' },
  restInhale: { right: arm(17, 28, -28), left: arm(19, 25, -28), lid: 'closed', breath: 1 },
}

const lerp = (a, b, t) => a + (b - a) * t
const blend = (a, b, t) => a.map((value, index) => lerp(value, b[index], t))
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const smooth = t => t * t * (3 - 2 * t)

function blendArm(a, b, t) {
  const lead = smooth(clamp(t / .92, 0, 1))
  const follow = smooth(clamp((t - .11) / .89, 0, 1))
  const turn = smooth(clamp((t - .19) / .81, 0, 1))
  // Follow the short roll across the back of the glove.
  const delta = ((b.turn - a.turn + 540) % 360) - 180
  const roll = ((a.turn + delta * turn + 540) % 360) - 180
  return arm(lerp(a.swing, b.swing, lead), lerp(a.bend, b.bend, follow),
    lerp(a.wrist, b.wrist, turn), roll, lerp(a.reach, b.reach, follow))
}

// The first traversal leads with the shoulder and resolves the wrist later.
// Recovery along the same sweep reuses those frames in reverse order.
const sweeps = new Map()
function motion(keys) {
  return keys.flatMap(([from, hold, steps = 1], index) => {
    const frames = [[from, hold]]
    if (steps === 1) return frames
    const [to] = keys[index + 1]
    const key = `${from}:${to}:${steps}`
    const reverse = sweeps.get(`${to}:${from}:${steps}`)
    if (reverse) return frames.concat(reverse.slice().reverse())
    if (sweeps.has(key)) return frames.concat(sweeps.get(key))
    const a = poses[from], b = poses[to]
    const samples = Array.from({ length: steps - 1 }, (_, index) => {
      const t = (index + 1) / steps
      const sample = `${key}:${index + 1}`
      poses[sample] = {
        ...(t < .5 ? a : b),
        left: blendArm(a.left ?? neutralLeft, b.left ?? neutralLeft, t),
        right: blendArm(a.right ?? neutralRight, b.right ?? neutralRight, t),
        legs: blend(a.legs ?? neutralLegs, b.legs ?? neutralLegs, t),
        soles: blend(a.soles ?? [0, 0], b.soles ?? [0, 0], t),
        tail: Math.round(lerp(a.tail ?? 0, b.tail ?? 0, t)),
      }
      return [sample, 72]
    })
    sweeps.set(key, samples)
    return frames.concat(samples)
  })
}

const clips = {
  idle: [['neutral', 650], ['inhale', 530], ['fullBreath', 740], ['inhale', 550], ['neutral', 1450]],
  blink: [['halfBlink', 55], ['shutEyes', 85], ['halfBlink', 55], ['neutral', 65]],
  doubleBlink: [['halfBlink', 55], ['shutEyes', 75], ['halfBlink', 50], ['neutral', 140], ['halfBlink', 50], ['shutEyes', 80], ['halfBlink', 55], ['neutral', 65]],
  wave: motion([['neutral', 100], ['waveReady', 80, 3], ['waveLift', 70, 3], ['waveOpen', 75], ['waveOut', 98, 2], ['waveIn', 92, 2], ['waveOut', 95, 2], ['waveIn', 99, 2], ['waveOut', 105], ['waveOpen', 70, 3], ['waveLift', 70, 3], ['waveReady', 75], ['neutral', 110]]),
  leftWave: motion([['neutral', 90], ['leftReady', 70, 3], ['leftLift', 80, 3], ['leftOpen', 78], ['leftOut', 105, 2], ['leftIn', 118, 2], ['leftOut', 110], ['leftOpen', 65, 3], ['leftLift', 72, 3], ['leftReady', 80], ['neutral', 110]]),
  lookAround: [['neutral', 80], ['glanceLeft', 310], ['glanceUp', 260], ['neutral', 90], ['glanceRight', 340], ['neutral', 140]],
  zeroGAdjustment: motion([['neutral', 90, 2], ['balanceStart', 75, 3], ['balanceOut', 180, 3], ['balanceTuck', 135, 2], ['jetReady', 75, 2], ['neutral', 105]]),
  helmetAdjustment: motion([['neutral', 90, 4], ['visorReach', 70, 3], ['visorTap', 100], ['visorHold', 195], ['visorTap', 85, 3], ['visorReach', 72, 4], ['neutral', 110]]),
  happy: motion([['neutral', 75, 2], ['happyReady', 70, 2], ['happyRise', 70, 2], ['happy', 235, 2], ['happyRise', 72, 2], ['happyReady', 72, 2], ['neutral', 115]]),
  jetpackCorrection: motion([['neutral', 90, 2], ['jetReady', 145, 2], ['jetFire', 105], ['jetFade', 125, 2], ['neutral', 100]]),
  curious: motion([['neutral', 60], ['glanceUp', 100, 3], ['curious', 425, 3], ['glanceLeft', 135], ['neutral', 100]]),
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

const radians = degrees => degrees * Math.PI / 180
const advance = ([x, y, z], angle, length, side, pitch) => {
  const plane = length * Math.cos(radians(pitch))
  return [
    x + side * Math.sin(radians(angle)) * plane,
    y + Math.cos(radians(angle)) * plane,
    z + Math.sin(radians(pitch)) * length,
  ]
}
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

const faceBottom = Math.max(...model.head.map(([, y]) => y))
const helmetGuard = (x, y, side) => y > faceBottom || (side > 0 ? x >= 69 : x <= 23)
function insidePolygon(points, x, y) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i]
    const [bx, by] = points[j]
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside
  }
  return inside
}

const torsoHeight = Math.max(...model.torso.map(([, y]) => y)) - Math.min(...model.torso.map(([, y]) => y))
const reachRatio = (model.arm.upper + model.arm.forearm + model.arm.pawLength) / torsoHeight
if (reachRatio < .62 || reachRatio > .67) throw new Error('Arm reach no longer matches the chibi proportions')
for (const [x, y] of model.shoulders) {
  if (!insidePolygon(model.torso, x, y)) throw new Error('Shoulder detached from its torso anchor')
}

function armRig(shoulder, { swing, bend, wrist: flex, turn, reach }, side) {
  const { upper, forearm, pawLength, shoulderLimits, elbowLimits, wristLimits } = model.arm
  for (const [angle, [min, max]] of [[swing, shoulderLimits], [bend, elbowLimits], [flex, wristLimits], [turn, [-180, 180]], [reach, [0, 42]]]) {
    if (!(angle >= min && angle <= max)) throw new Error('Arm angle outside the articulated range')
  }
  const anchor = [...shoulder, 0]
  const elbow = advance(anchor, swing, upper, side, reach * .44)
  const wrist = advance(elbow, swing + bend, forearm, side, reach)
  const pawPitch = reach * .52
  const tip = advance(wrist, swing + bend + flex, pawLength, side, pawPitch)
  const palm = advance(wrist, swing + bend + flex, pawLength / 2, side, pawPitch)
  const lengths = [distance(anchor, elbow), distance(elbow, wrist), distance(wrist, tip)]
  if (lengths.some((length, index) => Math.abs(length - [upper, forearm, pawLength][index]) > 1e-8)
    || distance(anchor, wrist) > upper + forearm + 1e-8) throw new Error('Arm rig changed its physical proportions')
  const front = palm[1] < 49
  return { shoulder: anchor, elbow, wrist, palm, swing, forearm: swing + bend, grip: swing + bend + flex,
    upperPixels: upper * Math.cos(radians(reach * .44)), forearmPixels: forearm * Math.cos(radians(reach)),
    pawProjection: Math.cos(radians(pawPitch)), facing: pawView(turn, flex), turn, side, front }
}

function localAxes([x, y], angle, side) {
  const dx = side * Math.sin(radians(angle)), dy = Math.cos(radians(angle))
  return (px, py) => [(px - x) * dx + (py - y) * dy, (px - x) * dy - (py - y) * dx]
}

const frameGeometry = []
function draw(index, { breath = 0, lid, gaze = [0, 0], left = neutralLeft, right = neutralRight, legs = neutralLegs, soles = [0, 0], tail = 0, smile, jet }) {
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
        if (insidePolygon(points, x, y)) pixel(x, y, color)
      }
    }
    if (edge) points.forEach(([x, y], i) => line(x, y, ...points[(i + 1) % points.length], edge))
  }

  const arms = [armRig(model.shoulders[0], left, -1), armRig(model.shoulders[1], right, 1)]

  const frontPads = new Map()
  const rearPads = new Map()
  function sleeve(arm) {
    const { upperWidth, forearmWidth, shoulderRadius, elbowRadius,
      cuffWidth, cuffLength, pawWidth, pawLength } = model.arm
    const { upperPixels, forearmPixels, pawProjection, facing } = arm
    const upperAxes = localAxes(arm.shoulder, arm.swing, arm.side)
    const lowerAxes = localAxes(arm.elbow, arm.forearm, arm.side)
    const pawAxes = localAxes(arm.wrist, arm.grip, arm.side)
    const orientation = Math.sign(arm.turn || 1) * arm.side
    const pawHalf = pawWidth * facing.width / 2
    const [xs, ys] = [0, 1].map(axis => [arm.shoulder, arm.elbow, arm.wrist, arm.palm].map(point => point[axis]))
    const points = []
    let palmPixelCount = 0
    let toePixelCount = 0
    const angle = radians(arm.grip)
    const dx = arm.side * Math.sin(angle), dy = Math.cos(angle)
    const padToe = new Set(facing.toes.map(lateral => {
      const h = facing.toeY * pawProjection
      const i = lateral * orientation
      return Math.round(arm.wrist[0] + h * dx + i * dy) + size * Math.round(arm.wrist[1] + h * dy - i * dx)
    }))
    for (let y = Math.floor(Math.min(...ys)) - pawWidth; y <= Math.ceil(Math.max(...ys)) + pawWidth; y++) {
      for (let x = Math.floor(Math.min(...xs)) - pawWidth; x <= Math.ceil(Math.max(...xs)) + pawWidth; x++) {
        const [u, v] = upperAxes(x, y)
        const [f, g] = lowerAxes(x, y)
        const [h, i] = pawAxes(x, y)
        const roundUpper = Math.hypot(u - clamp(u, 0, upperPixels), v)
        const roundFore = Math.hypot(f - clamp(f, 0, forearmPixels), g)
        const joint = Math.hypot(f, g)
        const shoulder = Math.hypot(u, v)
        const cuff = f >= forearmPixels - cuffLength && f <= forearmPixels && Math.abs(g) <= cuffWidth / 2
        const faceX = i * orientation
        const pawY = h / pawProjection
        const corner = 2.4
        const mitten = corner - Math.hypot(Math.max(0, Math.abs(pawY - (pawLength / 2 - .35)) - (pawLength / 2 + .35 - corner)),
          Math.max(0, Math.abs(faceX - facing.offset) - (pawHalf - corner)))
        const thumb = facing === pawViews.palm || facing === pawViews.quarterPalm
          ? 2.05 - Math.hypot(pawY - 1.25, faceX - (pawHalf - .7)) : -1
        const pawEdge = Math.max(mitten, thumb)
        let color
        if (pawEdge >= 0) {
          if (pawEdge < .76) color = ink
          else if (padToe.has(y * size + x)) {
            color = fur.padHighlight
            toePixelCount++
          } else if (facing.toes.length && Math.hypot((pawY - 1.92) / 1.25, (faceX - facing.pad) / 1.8) <= 1) {
            color = pawY < 1.75 ? fur.padShadow : fur.padBase
            palmPixelCount++
          } else {
            color = Math.abs(faceX - facing.offset) > pawHalf - 1.35 ? silver : white
          }
        } else if (cuff) color = Math.abs(g) > cuffWidth / 2 - .8 ? ink : f > forearmPixels - 1.05 ? lilac : steel
        else if (joint < elbowRadius - .8) color = g > 1.15 ? steel : silver
        else if (roundFore <= forearmWidth / 2 - .9) color = g < -.85 ? white : silver
        else if (roundUpper <= upperWidth / 2 - .9 || shoulder <= shoulderRadius - 1) color = v < -1 ? white : silver
        else if (roundUpper <= upperWidth / 2 || roundFore <= forearmWidth / 2 || shoulder <= shoulderRadius) color = ink
        if (color) points.push({ x, y, color, paw: pawEdge >= 0, lower: cuff || roundFore <= forearmWidth / 2 })
      }
    }
    if (facing.toes.length && (palmPixelCount < 2 || toePixelCount < facing.toes.length)) {
      throw new Error(`Palm markings lost during rasterization in frame ${index} at roll ${arm.turn} (palm ${palmPixelCount}, toes ${toePixelCount})`)
    }
    return points
  }

  const sleeves = arms.map(sleeve)
  const isPad = color => color === fur.padHighlight || color === fur.padBase || color === fur.padShadow
  function paintLimb(point) {
    const { x, y, color } = point
    pixel(x, y, color)
    if (isPad(color)) frontPads.set(y * size + x, color + 'ff')
  }

  // The wider suit overlaps the fitted jetpack and the padded tail root.
  if (jet) {
    polygon([[71,72],[76,72],[76,76],[73,80+jet],[71,77]], lilac)
    line(73, 75, 73, 78 + jet, glint, 2)
    pixel(75, 82 + jet, blue)
  }
  polygon(model.backpack, steel, ink)
  polygon([[65,45],[70,45],[75,49],[76,65],[74,70],[70,72],[65,69]], silver, ink)
  polygon([[68,50],[74,49],[75,65],[72,69],[68,67]], steel)
  line(74, 52, 74, 61, blue)
  rect(73, 65, 2, 2, lilac)
  polygon(model.tail.map(([x, y]) => [x, y + (x >= 90 ? tail : 0)]), fur.shadow, ink)
  line(78, 58, 88, 54 + tail, fur.fur, 2)
  line(80, 74, 87, 68, fur.edge)
  line(69, 75, 74, 74, fur.coat)

  // The sole is the underside of the boot. Lifting the ankle reveals it
  // from the toe back toward the heel, including the recessed grip pads.
  model.hips.forEach(([x, y], leg) => {
    const a = radians(legs[leg])
    const place = ([dx, dy]) => [
      Math.round(x + dx * Math.cos(a) + dy * Math.sin(a)),
      Math.round(y - dx * Math.sin(a) + dy * Math.cos(a)),
    ]
    const exposure = soles[leg]
    polygon(model.leg.map(place), silver, ink)
    polygon(model.bootPanel.map(place), white)
    line(...place([-7, 16]), ...place([7, 16]), steel)
    line(...place([-6, 10]), ...place([5, 10]), blue)
    line(...place([-5, 13]), ...place([2, 13]), glint)
    if (exposure < .24) return
    const solePoint = ([dx, dy]) => place([dx, model.bootTip - (model.bootTip - dy) * exposure])
    polygon(model.bootSole.map(solePoint), steel, ink)
    const pad = (dx, dy, color) => {
      const [px, py] = solePoint([dx, dy])
      pixel(px, py, color)
      rearPads.set(py * size + px, color + 'ff')
    }
    if (exposure >= .48) {
      for (const toe of [-4, 0, 4]) pad(toe, 15.9, fur.padHighlight)
      for (const palm of [-1, 0, 1]) pad(palm, 12.9, fur.padBase)
      if (exposure >= .72) {
        pad(0, 11.7, fur.padShadow)
        pad(-1, 13.95, fur.padBase)
        pad(0, 13.95, fur.padHighlight)
        pad(1, 13.95, fur.padBase)
      }
    }
  })

  polygon(model.torso, silver, ink)
  polygon([[35,48],[57,47],[62,50],[65,55],[65,63],[63,67],[58,70],[50,72],[39,71],
    [34,69],[30,66],[28,61],[29,54],[32,50]], white)
  polygon([[28,62],[31,66],[36,69],[43,71],[55,71],[62,68],[68,63],[66,69],[62,72],
    [56,75],[39,75],[33,73],[29,69]], '#6876a8')
  polygon([[31,68],[37,71],[46,73],[56,72],[63,69],[62,72],[55,75],[40,75],[35,73]], steel)
  line(31, 67, 39, 71, lilac)
  line(39, 71, 54, 72, lilac, 2)
  line(55, 72, 63, 69, lilac)
  line(32, 61, 33, 64, glint)
  rect(37, 52, 11, 7, steel)
  rect(38, 53, 9, 5, '#27375f')
  rect(39, 54, 3, 3, blue)
  rect(43, 54, 1, 3, lilac)
  rect(45, 54, 1, 2, glint)
  rect(51, 53, 7, 8, '#5c58a2')
  line(52, 54, 56, 54, glint)
  line(56, 54, 52, 59, glint)
  line(52, 59, 56, 59, glint)
  line(39, 64 - breath, 43, 65 - breath, silver)
  line(43, 65 - breath, 53, 65 - breath, silver)
  line(53, 65 - breath, 57, 64 - breath, silver)
  rect(44, 66, 6, 3, steel)
  rect(46, 66, 2, 2, blue)

  // The helmet covers the shoulders and the rear edge of any lifted sleeve.
  sleeves.forEach(points => points.forEach(paintLimb))

  // Rounded shell, broad visor and a short collar nestled against the suit.
  polygon([[33,40],[62,40],[66,45],[65,49],[59,51],[35,51],[30,49],[28,45]], steel, ink)
  line(34, 49, 59, 49, lilac, 2)
  polygon(model.helmet, silver, ink)
  polygon([[29,9],[54,8],[65,10],[71,16],[75,25],[75,32],[72,38],[66,43],[58,46],
    [34,46],[26,44],[20,39],[17,32],[18,21],[23,14]], white)
  polygon([[28,14],[55,12],[65,15],[69,20],[71,27],[71,33],[68,39],[62,43],[55,45],
    [34,45],[26,42],[22,37],[20,31],[22,22]], '#29385a', ink)
  polygon([[29,16],[54,14],[64,17],[68,21],[69,27],[69,33],[66,38],[61,41],[54,43],
    [33,43],[27,40],[23,34],[23,25]], '#40527d')
  line(23, 33, 28, 40, '#6876a8')
  line(60, 42, 68, 36, blue)
  rect(15, 29, 5, 9, steel)
  rect(16, 30, 2, 4, blue)
  rect(73, 27, 5, 10, steel)
  rect(74, 28, 2, 4, lilac)

  // Full cheeks and a two-lobed muzzle retain the original tuxedo markings.
  polygon(model.head, fur.ink, '#131824')
  polygon([[31,23],[32,18],[36,23],[34,26]], fur.ear)
  polygon([[54,23],[59,18],[61,24],[58,26]], fur.ear)
  polygon([[32,28],[37,25],[53,24],[60,27],[63,31],[62,36],[58,39],[52,41],
    [41,41],[35,39],[31,35]], fur.coat)
  line(33, 28, 38, 25, fur.edge)
  line(52, 25, 58, 27, fur.fur)
  polygon([[35,34],[39,33],[43,35],[44,33],[48,33],[50,35],[54,33],[59,34],
    [60,37],[57,40],[52,42],[43,42],[38,40],[34,37]], fur.whiteMid)
  polygon([[42,36],[46,35],[49,36],[53,36],[55,38],[52,40],[42,40],[39,38]], fur.white)
  rect(45, 35, 3, 2, fur.nose)
  rect(46, 37, 1, 1, fur.ink)
  if (smile) rect(45, 39, 3, 1, fur.ear)
  for (const x of [37, 52]) {
    if (lid === 'happy') {
      line(x, 31, x + 2, 29, fur.gold)
      line(x + 2, 29, x + 4, 31, fur.gold)
    } else if (lid === 'closed') line(x, 31, x + 4, 31, fur.gold)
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
  pixel(37, 36, fur.silver)
  pixel(57, 36, fur.silver)
  line(26, 23, 30, 19, '#a8c7f2')
  line(26, 24, 26, 28, '#83ace4')
  line(31, 10, 41, 9, glint)
  line(61, 12, 67, 15, '#c4c2fe')

  // Only the near forearm and paw can cross the side of the helmet.
  const overlay = new Map()
  arms.forEach((arm, side) => {
    if (!arm.front) return
    for (const point of sleeves[side]) {
      if (!(point.paw || point.lower) || !helmetGuard(point.x, point.y, arm.side)) continue
      paintLimb(point)
      overlay.set(point.y * size + point.x, point.color + 'ff')
    }
  })
  frameGeometry[index] = { arms, overlay, frontPads, rearPads, soles }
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
  const { arms, overlay, frontPads, rearPads, soles } = frameGeometry[index]
  const padColors = [fur.padBase, fur.padHighlight, fur.padShadow].map(color => color + 'ff')
  if (Boolean(rearPads.size) !== soles.some(exposure => exposure >= .48)) throw new Error(`Incorrect boot sole visibility in ${name}`)
  for (const arm of arms) {
    const [x, y] = arm.palm.map(Math.round)
    const key = y * size + x
    const color = at(index, x, y)
    if (![white + 'ff', silver + 'ff', ...padColors].includes(color)
      || (arm.front && overlay.get(key) !== color)) throw new Error(`Paw disconnected or occluded in ${name} at ${x},${y}`)
  }
  let visible = 0
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const value = at(index, x, y)
    if (!palette.has(value)) throw new Error(`Unexpected palette or alpha in ${name}`)
    const foreground = overlay.get(y * size + x)
    if (foreground && foreground !== value) throw new Error(`Occluded forearm in ${name} at ${x},${y}`)
    if (y <= faceBottom && !inEye(x, y) && !inSmile(x, y) && !foreground) {
      const master = at(0, x, y)
      if (master !== '#00000000' && master !== value) throw new Error(`Changed visor or facial markings in ${name} at ${x},${y}`)
    }
    if (padColors.includes(value) && ![frontPads.get(y * size + x), rearPads.get(y * size + x)].includes(value)) {
      throw new Error(`Pad color outside a palm or exposed sole in ${name} at ${x},${y}`)
    }
    if (value === '#00000000') continue
    visible++
    if (x < 2 || y < 2 || x >= size - 2 || y >= size - 2) throw new Error(`Clipped atlas frame: ${name}`)
  }
  for (const layer of [frontPads, rearPads]) {
    for (const [key, expected] of layer) {
      if (at(index, key % size, Math.floor(key / size)) !== expected) throw new Error(`Pad unexpectedly occluded in ${name}`)
    }
  }
  if (visible < 1800) throw new Error(`Incomplete sprite frame: ${name}`)
  for (const [x, y] of [[56, 6], [33, 10], [47, 17], [45, 36], [36, 48], [44, 67]]) {
    if (at(index, x, y) !== at(0, x, y)) throw new Error(`Changed helmet, muzzle, or suit registration in ${name}`)
  }
  if (/^(halfBlink|shutEyes|glance(?:Left|Right|Up))$/.test(name)) {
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
