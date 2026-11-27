// Canonical gesture catalog. Durations and frame order retained from the production mascot.
const neutralLegs = [-3, 3]
const arm = (swing, bend, wrist, turn = 172, reach = 0) => ({ swing, bend, wrist, turn, reach })
const neutralLeft = arm(25, 15, -15)
const neutralRight = arm(25, 13, -16)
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

export { poses, clips, neutralLeft, neutralRight, neutralLegs }
