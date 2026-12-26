import { memo, useEffect, useRef, useSyncExternalStore } from 'react'
import './comet.css'

const trailSize = 48
const sparkleCount = 56
const trailLife = 545
const colors = ['#f4faff', '#a5d4ff', '#82a6ff', '#a499ff', '#b394ff']
const dustColors = ['#edf7ff', '#add7ff', '#d9ccff', '#baa6ff']
const pool = (count: number) => Array.from({ length: count }, (_, index) => index)
const capability = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)')
function subscribe(notify: () => void) {
  capability.addEventListener('change', notify)
  return () => capability.removeEventListener('change', notify)
}

export default function CometCursor() {
  const enabled = useSyncExternalStore(subscribe, () => capability.matches)
  return enabled ? <CometTrail /> : null
}

const CometTrail = memo(function CometTrail() {
  const trail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = trail.current!
    const head = root.querySelector<HTMLElement>('.comet-head')!
    const segments = Array.from(root.querySelectorAll<HTMLElement>('.comet-segment'))
    const sparkles = Array.from(root.querySelectorAll<HTMLElement>('.comet-sparkle'))
    const points = Array.from({ length: trailSize + 1 }, () => ({ x: 0, y: 0, at: 0 }))
    const bursts: (Animation | undefined)[] = []
    let next = 0
    let count = 0
    let active = 0
    let frame = 0
    let speed = 0
    let sparkle = 0
    let lastSparkle = 0
    let dustDistance = 0
    let modal = Boolean(document.querySelector('dialog[open]'))

    function draw(now: number) {
      frame = 0
      const latest = points[(next - 1 + points.length) % points.length]
      const age = Math.max(0, now - latest.at)
      const length = 52 + speed * 68
      const width = 3 + speed * .9
      let distance = 0
      let used = 0

      if (count > 1 && age < trailLife) {
        const fade = (1 - age / trailLife) ** 1.7
        head.style.transform = `translate3d(${latest.x}px, ${latest.y}px, 0)`
        head.style.opacity = String(fade * Math.min(1, .84 + speed * .06))
        for (let i = 1; i < count && distance < length && used < segments.length; i++) {
          const a = points[(next - i + points.length) % points.length]
          const b = points[(next - i - 1 + points.length) % points.length]
          const dx = b.x - a.x
          const dy = b.y - a.y
          const span = Math.hypot(dx, dy)
          const segmentAge = Math.max(age, now - b.at)
          if (segmentAge >= trailLife) break
          const drawn = Math.min(span, length - distance)
          const angle = Math.atan2(dy, dx)
          // Subdivide fast samples so long strokes still taper and change color.
          for (let offset = 0; offset < drawn && used < segments.length; offset += 13) {
            const piece = Math.min(13, drawn - offset)
            const taper = 1 - (distance + offset + piece * .5) / length
            const thickness = Math.max(.55, width * (.25 + taper * .75))
            const element = segments[used++]
            const x = a.x + dx * offset / span
            const y = a.y + dy * offset / span
            element.style.setProperty('--trail-color', colors[Math.min(colors.length - 1, Math.floor((1 - taper) * colors.length))])
            element.style.transform = `translate3d(${x}px, ${y - .5}px, 0) rotate(${angle}rad) scale(${(piece+1)/14}, ${thickness})`
            element.style.opacity = String((1 - segmentAge / trailLife) ** 1.7 * (.16 + taper * .84))
          }
          distance += drawn
        }
        frame = requestAnimationFrame(draw)
      } else {
        head.style.opacity = '0'
        count = 0
        speed = 0
        dustDistance = 0
      }
      while (active > used) segments[--active].style.opacity = '0'
      active = used
    }

    function emit(x: number, y: number, directionX: number, directionY: number) {
      const index = sparkle++ % sparkleCount
      const element = sparkles[index]
      const wake = 9
      const drift = (Math.random() - .5) * 31 - directionX * wake
      const drop = 33 + Math.random() * 40
      // The particle keeps some of the travel's direction before falling away.
      function pose(offset: number, opacity: number, scale: number) {
        const dy = drop * offset ** 1.55 - directionY * wake * offset
        return { offset, opacity: opacity * .95, transform: `translate(${drift * offset}px, ${dy}px) scale(${scale})` }
      }
      bursts[index]?.cancel()
      element.style.translate = `${x}px ${y}px`
      element.style.setProperty('--dust-size', `${1.5 + Math.random() * 1.7}px`)
      element.style.setProperty('--dust-color', dustColors[index % dustColors.length])
      bursts[index] = element.animate(
        [pose(0, .58, .82), pose(.17, 1, 1.15), pose(.37, .41, .69), pose(.57, .78, .94), pose(1, 0, .25)],
        { duration: 560 + Math.random() * 270 },
      )
    }

    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || modal) return
      const now = performance.now()
      const { clientX: x, clientY: y } = event
      if (count) {
        const last = points[(next - 1 + points.length) % points.length]
        const dx = x - last.x, dy = y - last.y
        const distance = Math.hypot(dx, dy)
        const elapsed = now - last.at
        if (distance < 1.75) return
        if (elapsed > 135 || distance > 220) {
          // Re-anchor after a pause or discontinuous pointer jump.
          count = 0
          speed = 0
          dustDistance = 0
        } else {
          const velocity = Math.min(2.7, distance / Math.max(elapsed, 6))
          speed += (velocity - speed) * .36
          dustDistance += distance
          if (dustDistance >= 12 && now - lastSparkle >= 32) {
            const amount = speed > .95 ? 2 : 1
            for (let i = 0; i < amount; i++) {
              const along = (i + .4) / amount
              emit(last.x + dx * along, last.y + dy * along, dx / distance, dy / distance)
            }
            dustDistance = 0
            lastSparkle = now
          }
        }
      }
      const point = points[next]
      point.x = x
      point.y = y
      point.at = now
      next = (next + 1) % points.length
      count = Math.min(count + 1, points.length)
      if (count > 1 && !frame) frame = requestAnimationFrame(draw)
    }

    function stop() {
      cancelAnimationFrame(frame)
      frame = 0
      count = 0
      speed = 0
      dustDistance = 0
      lastSparkle = 0
      head.style.opacity = '0'
      while (active) segments[--active].style.opacity = '0'
      bursts.forEach(animation => animation?.cancel())
    }

    function opened() { modal = true; stop() }
    function closed() { modal = Boolean(document.querySelector('dialog[open]')) }
    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('visibilitychange', stop)
    document.documentElement.addEventListener('pointerleave', stop)
    window.addEventListener('portfolio:dialog-open', opened)
    window.addEventListener('portfolio:dialog-close', closed)
    return () => {
      document.removeEventListener('visibilitychange', stop)
      document.documentElement.removeEventListener('pointerleave', stop)
      window.removeEventListener('portfolio:dialog-open', opened)
      window.removeEventListener('portfolio:dialog-close', closed)
      window.removeEventListener('pointermove', move)
      stop()
    }
  }, [])
  return <div ref={trail} className="comet-cursor" aria-hidden="true">
    {pool(trailSize).map(index => <i className="comet-segment" key={index} />)}
    {pool(sparkleCount).map(index => <i className="comet-sparkle" data-star={index % 4 === 0 ? '' : undefined} key={index} />)}
    <i className="comet-head" />
  </div>
})
