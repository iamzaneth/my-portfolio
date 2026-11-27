import { chapterDepth, fadeBetween, worldPosition, type WorldPosition } from './cosmicTravel'

const colors = ['#bacbff', '#9dadf4', '#d0c1fa', '#e1e9ff']
const depthBands = [
  { count: 76, from: 1150, to: 1880, radius: .8, light: .62, horizon: 2200 },
  { count: 60, from: 740, to: 1250, radius: .92, light: .73, horizon: 1375 },
  { count: 74, from: 450, to: 1030, radius: 1, light: .81, horizon: 1020 },
  { count: 68, from: 90, to: 830, radius: 1.15, light: .9, horizon: 740 },
]

let seed = 382919
function roll() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

// Seed the entire route once. A star keeps its position after leaving the viewport.
const stars = depthBands.flatMap(band => Array.from({ length: band.count }, (_, index) => {
  const z = band.from + (band.to - band.from) * (index + roll()) / band.count
  const origin = worldPosition((z - 230) / chapterDepth)
  const spread = z - origin.z
  return {
    x: origin.x + (roll() * 2 - 1) * spread * .81,
    y: origin.y + (roll() * 2 - 1) * spread * .62,
    z,
    radius: (.48 + roll() * .51) * band.radius,
    light: (.32 + roll() * .54) * band.light,
    horizon: band.horizon,
    color: colors[Math.floor(roll() * colors.length)],
    phase: roll() * Math.PI * 2,
    density: roll(),
    foreground: roll() > .86,
  }
}))

export const nearPlane = 52

export function createView(width: number, height: number) {
  return { width, height, centerX: width * .5, centerY: height * .48, focalX: width * .71, focalY: height * .91 }
}

export type SpaceView = ReturnType<typeof createView>

export function createStarfield(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (!context) return
  const priorX = new Float32Array(stars.length)
  const priorY = new Float32Array(stars.length)
  let view = createView(0, 0)
  let density = 1
  let mobile = false
  let previousTime = 0

  function resize(next: SpaceView, compact: boolean) {
    view = next
    mobile = compact
    density = compact ? .46 : next.width < 1100 ? .7 : 1
    const ratio = Math.min(window.devicePixelRatio || 1, compact ? 1.3 : 1.65)
    canvas.width = Math.max(1, Math.round(view.width * ratio))
    canvas.height = Math.max(1, Math.round(view.height * ratio))
    context!.setTransform(ratio, 0, 0, ratio, 0, 0)
    context!.lineCap = 'round'
    previousTime = 0
    priorX.fill(NaN)
    priorY.fill(NaN)
  }

  function draw(camera: WorldPosition, now: number, traveling: boolean, reduced: boolean) {
    const { width, height, centerX, centerY, focalX, focalY } = view
    const dt = now - previousTime
    const withTrails = traveling && !reduced && dt >= 4 && dt <= 80 && previousTime !== 0
    const paint = context!
    paint.clearRect(0, 0, width, height)

    for (let i = 0; i < stars.length; i++) {
      const star = stars[i]
      if (star.density > density) continue
      const depth = star.z - camera.z
      if (depth <= nearPlane) { priorX[i] = NaN; priorY[i] = NaN; continue }

      const x = centerX + (star.x - camera.x) * focalX / depth
      const y = centerY + (star.y - camera.y) * focalY / depth
      const dx = x - priorX[i]
      const dy = y - priorY[i]
      priorX[i] = x
      priorY[i] = y
      const edge = Math.min(x, y, width - x, height - y)
      if (edge < -20) continue

      const fade = fadeBetween(nearPlane, 115, depth) * fadeBetween(-20, 16, edge)
        * (1 - fadeBetween(star.horizon - 155, star.horizon, depth))
      const radius = Math.max(.36, Math.min(2.05, star.radius * (320 / depth) ** .58))
      const twinkle = reduced || traveling ? 1 : .96 + .04 * Math.sin(now * .0012 + star.phase)
      const light = star.light * fade * (.66 + .34 * Math.min(1, 460 / depth)) * twinkle

      if (withTrails && depth < 430) {
        const distance = Math.hypot(dx, dy)
        const speed = distance / dt
        if (speed > .075) {
          const cap = depth > 250 ? 11 : star.foreground ? 62 : 38
          const length = Math.min(cap * (mobile ? .6 : 1), speed * 68)
          const endX = dx / distance * length
          const endY = dy / distance * length
          paint.strokeStyle = star.color
          paint.lineWidth = Math.min(1.38, radius * .94)
          paint.globalAlpha = light * .26 * fadeBetween(.075, .48, speed)
          paint.beginPath()
          paint.moveTo(x - endX, y - endY)
          paint.lineTo(x, y)
          paint.stroke()
          paint.globalAlpha *= 2.25
          paint.beginPath()
          paint.moveTo(x - endX * .46, y - endY * .46)
          paint.lineTo(x, y)
          paint.stroke()
        }
      }

      paint.globalAlpha = light
      paint.fillStyle = star.color
      paint.beginPath()
      paint.arc(x, y, radius, 0, Math.PI * 2)
      paint.fill()
    }
    paint.globalAlpha = 1
    previousTime = now
  }

  return { resize, draw }
}
