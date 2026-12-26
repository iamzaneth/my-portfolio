import type { FlightView } from './flightView'
import { createCosmicEnvironment } from './cosmicEnvironment'

const colors = ['#9dbafa', '#c8d9ff', '#b0a4f5']
const depthBands = [
  { count: 120, near: 2.8, span: 4.2, spread: 5.7, size: .63, light: .63, streak: 0, streakEvery: 1, exposure: 0 },
  { count: 96, near: 1.32, span: 2.75, spread: 3.1, size: .87, light: .77, streak: 20, streakEvery: 4, exposure: 40 },
  { count: 64, near: .56, span: 1.66, spread: 1.58, size: 1.05, light: .94, streak: 84, streakEvery: 2, exposure: 122 },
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
      color: colors[Math.floor(random() * colors.length)],
    })),
  }))
}

const bands = seededStars()
bands.push({ count: 9, near: .42, span: 3.6, spread: 2.6, size: 1.18, light: .58,
  streak: 84, streakEvery: 2, exposure: 122,
  stars: Array.from({ length: 9 }, (_, i) => ({
    x: Math.sin(i * 127.1 + 4) * 2.6, y: Math.sin(i * 311.7 + 9) * 2.6,
    z: (i * .417) % 3.6, size: .8, light: .65, color: colors[i % colors.length],
  })),
})

export function createStarfield(canvas: HTMLCanvasElement, invalidate: () => void) {
  const environment = createCosmicEnvironment(invalidate)
  const context = canvas.getContext('2d')
  let width = 0
  let height = 0
  let compact = false
  let previous: FlightView | undefined
  let previousTime = 0

  function resize(viewportWidth: number, viewportHeight: number, isCompact: boolean) {
    if (!context) return
    width = viewportWidth
    height = viewportHeight
    compact = isCompact
    previous = undefined
    if (width && height) void environment.resize(width)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const backingWidth = Math.max(1, Math.round(width * dpr))
    const backingHeight = Math.max(1, Math.round(height * dpr))
    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
      canvas.width = backingWidth
      canvas.height = backingHeight
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  function draw(view: FlightView, velocity: number) {
    if (!context || !width || !height) return
    const now = performance.now()
    const dt = now - previousTime
    const trail = Math.abs(velocity) > .00014 && dt > 3 && dt < 56 ? previous : undefined
    previous = view
    previousTime = now
    const halfWidth = width * .5
    const halfHeight = height * .5
    context.clearRect(0, 0, width, height)
    environment.draw(context, view, 0)
    environment.draw(context, view, 1)

    for (const [bandIndex, band] of bands.entries()) {
      if (bandIndex === 1) environment.draw(context, view, 2)
      const margin = band.streak + 8
      for (let i = 0; i < band.count; i++) {
        const star = band.stars[i]
        // Both ends fade before the depth interval wraps. Never draw a trail
        // across that seam, in either direction.
        const z = star.z - view.z
        const cycle = Math.floor(z / band.span)
        const wrapped = z - cycle * band.span
        const fade = Math.min(1, wrapped / .24, (band.span - wrapped) / .34)
        if (fade <= .01) continue
        const depth = band.near + wrapped
        const x = view.centerX + (star.x - view.x) * halfWidth / depth
        const y = view.centerY + (star.y - view.y) * halfHeight / depth
        if (x < -margin || y < -margin || x > width + margin || y > height + margin) continue
        const proximity = Math.min(1, 1.1 / depth)
        const reference = bandIndex === 2 && i % 19 === 0
        const alpha = Math.min(1, star.light * band.light * fade * (.48 + .52 * proximity) * (reference ? 1.5 : 1))
        const radius = star.size * band.size * (.72 + proximity * .79) * (reference ? 1.5 : 1) * (compact ? .82 : 1)
        context.fillStyle = star.color

        if (trail && band.streak && i % band.streakEvery === 0 && fade > .12) {
          const lastZ = star.z - trail.z
          if (Math.floor(lastZ / band.span) === cycle) {
            const lastDepth = band.near + lastZ - cycle * band.span
            const dx = x - (trail.centerX + (star.x - trail.x) * halfWidth / lastDepth)
            const dy = y - (trail.centerY + (star.y - trail.y) * halfHeight / lastDepth)
            const travel = Math.hypot(dx, dy)
            const desktopLimit = i % 6 === 0 ? band.streak : Math.min(56, band.streak)
            const cap = compact ? desktopLimit * .28 : desktopLimit
            const length = Math.min(cap, travel / dt * band.exposure)
            if (length > (compact ? 3.5 : 4)) {
              const tail = length / travel
              const thickness = radius * .72
              const nx = dy / travel * thickness
              const ny = dx / travel * thickness
              const tailX = x - dx * tail, tailY = y - dy * tail
              const streak = context.createLinearGradient(tailX, tailY, x, y)
              streak.addColorStop(0, star.color + '00')
              streak.addColorStop(1, star.color)
              context.fillStyle = streak
              context.globalAlpha = alpha * Math.min(.78, length / 24)
              context.beginPath()
              context.moveTo(tailX, tailY)
              context.lineTo(x - nx, y + ny)
              context.lineTo(x + nx, y - ny)
              context.fill()
              context.fillStyle = star.color
            }
          }
        }
        if (x < -3 || y < -3 || x > width + 3 || y > height + 3) continue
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
