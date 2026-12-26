import { chapterDistance } from '../chapters/flightPath.ts'
import type { FlightView } from './flightView'
import { createCosmicEnvironment } from './cosmicEnvironment'

const colors = ['#9dbafa', '#c8d9ff', '#b0a4f5']
const depthBands = [
  { count: 120, near: 2.8, span: 4.2, spread: 5.7, size: .63, light: .63, exposure: 24 },
  { count: 96, near: 1.32, span: 2.75, spread: 3.1, size: .87, light: .77, exposure: 75 },
  { count: 64, near: .56, span: 1.66, spread: 1.58, size: 1.05, light: .94, exposure: 138 },
  // A deeper volume of fine dust catches the light as we pick up speed.
  { count: 270, near: .35, span: 3.3, spread: 2.46, size: .86, light: .93, exposure: 172 },
]

function seededStars() {
  let seed = 382919
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  return depthBands.map(band => ({
    ...band,
    stars: Array.from({ length: band.count }, () => ({
      x: (random() * 2 - 1) * band.spread,
      y: (random() * 2 - 1) * band.spread,
      z: random() * band.span,
      size: .53 + random() * .45,
      light: .43 + random() * .56,
      color: Math.floor(random() * colors.length),
    })),
  }))
}

const bands = seededStars()

// One reusable, feathered beam per tint. The bright end is the star's
// current position. Projecting the other end backwards gives the exposure.
function makeBeam(color: string) {
  const stamp = document.createElement('canvas')
  stamp.width = 192
  stamp.height = 20
  const ctx = stamp.getContext('2d')
  if (!ctx) return stamp
  const gradient = ctx.createLinearGradient(0, 0, stamp.width, 0)
  gradient.addColorStop(0, color + '00')
  gradient.addColorStop(.52, color + '72')
  gradient.addColorStop(.94, color)
  gradient.addColorStop(1, '#eef6ff')
  ctx.fillStyle = gradient
  ctx.shadowColor = color
  ctx.shadowBlur = 6
  ctx.beginPath()
  ctx.moveTo(0, 10)
  ctx.lineTo(192, 8)
  ctx.lineTo(192, 12)
  ctx.fill()
  return stamp
}

export function createStarfield(canvas: HTMLCanvasElement, invalidate: () => void) {
  const environment = createCosmicEnvironment(invalidate)
  const context = canvas.getContext('2d')
  const beams = context ? colors.map(makeBeam) : []
  let width = 0
  let height = 0
  let compact = false
  let dpr = 1
  let glow: CanvasGradient

  function resize(viewportWidth: number, viewportHeight: number, isCompact: boolean) {
    if (!context) return
    width = viewportWidth
    height = viewportHeight
    compact = isCompact
    if (width && height) void environment.resize(width)
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    const backingWidth = Math.max(1, Math.round(width * dpr))
    const backingHeight = Math.max(1, Math.round(height * dpr))
    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
      canvas.width = backingWidth
      canvas.height = backingHeight
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    const x = width * .54, y = height * .46
    glow = context.createRadialGradient(x, y, 0, x, y, Math.hypot(width, height) * .56)
    glow.addColorStop(0, '#7380ff00')
    glow.addColorStop(.38, '#697eff12')
    glow.addColorStop(.73, '#447deb32')
    glow.addColorStop(1, '#a560ff40')
  }

  function draw(view: FlightView, velocity: number) {
    if (!context || !width || !height) return
    const speed = velocity * chapterDistance * view.travelScale
    const thrust = Math.min(1, Math.max(0, (Math.abs(velocity) - .00008) / .0018))
    const boost = thrust < .03 ? 0 : thrust * thrust * (3 - 2 * thrust)
    const halfWidth = width * .5
    const halfHeight = height * .5
    const limit = Math.hypot(width, height) * .19
    context.clearRect(0, 0, width, height)
    environment.draw(context, view, 0)
    environment.draw(context, view, 1)

    for (const [bandIndex, band] of bands.entries()) {
      if (bandIndex === 1) {
        environment.draw(context, view, 2)
        if (boost) {
          context.globalAlpha = boost
          context.fillStyle = glow
          context.fillRect(0, 0, width, height)
        }
      }
      const dust = bandIndex === 3
      if (dust && !boost) continue
      const margin = boost ? limit : 6
      for (let i = 0; i < band.count; i++) {
        const star = band.stars[i]
        const z = star.z - view.z
        const cycle = Math.floor(z / band.span)
        const wrapped = z - cycle * band.span
        const fade = Math.min(1, wrapped / .24, (band.span - wrapped) / .34)
        if (fade <= .01) continue
        // Reassign each ray while invisible at the depth seam. Reverse
        // travel always retraces the same sky, even across multiple stops.
        const ray = band.stars[(i + Math.abs(cycle) * 43) % band.count]
        const depth = band.near + wrapped
        const x = view.centerX + (ray.x - view.x) * halfWidth / depth
        const y = view.centerY + (ray.y - view.y) * halfHeight / depth
        if (x < -margin || y < -margin || x > width + margin || y > height + margin) continue
        const proximity = Math.min(1, 1.1 / depth)
        const reference = bandIndex === 2 && i % 19 === 0
        const light = star.light * band.light * fade * (.48 + .52 * proximity) * (reference ? 1.5 : 1)
        const alpha = Math.min(1, light * (dust ? boost : 1 + boost * .48))
        const radius = star.size * band.size * (.72 + proximity * .79) * (reference ? 1.5 : 1) * (compact ? .82 : 1)

        if (boost && (bandIndex > 0 || i % 3 === 0)) {
          const dx = x - view.focusX, dy = y - view.focusY
          const reach = Math.hypot(dx, dy)
          // Exposure in world units makes the streak independent of refresh
          // rate. Clamp at the depth seam so there is no wraparound flash.
          const travel = speed > 0 ? Math.min(speed * band.exposure, band.span - wrapped)
            : Math.max(speed * band.exposure, -wrapped)
          const length = Math.min(limit, reach * Math.abs(travel) / (depth + travel))
          if (length > 2) {
            const scale = Math.sign(speed) / reach
            const a = dx * scale * dpr, b = dy * scale * dpr
            const thickness = Math.max(.72, radius * (dust ? 1.55 : 1.22))
            context.globalAlpha = alpha * Math.min(1, length / 14) * Math.sqrt(boost)
            context.setTransform(a, b, -b, a, x * dpr, y * dpr)
            context.drawImage(beams[star.color], -length, -thickness * 2.5, length, thickness * 5)
            context.setTransform(dpr, 0, 0, dpr, 0, 0)
          }
        }
        if (x < -3 || y < -3 || x > width + 3 || y > height + 3) continue
        context.fillStyle = colors[star.color]
        if (reference && radius > .9) {
          context.globalAlpha = alpha * .18
          context.fillRect(x - radius * 3.2, y - .3, radius * 6.4, .6)
          context.fillRect(x - .3, y - radius * 3.2, .6, radius * 6.4)
        }
        context.globalAlpha = alpha
        if (radius < .5) context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
        else {
          context.beginPath()
          context.arc(x, y, radius, 0, Math.PI * 2)
          context.fill()
        }
      }
    }
    context.globalAlpha = 1
  }

  return { resize, draw, dispose: environment.dispose }
}
