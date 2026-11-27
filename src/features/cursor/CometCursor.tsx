import { useEffect, useRef } from 'react'
import './comet.css'

const trailSize = 18
const sparkleCount = 5
const trailLife = 410
const colors = ['#dbeaff', '#60a5fa', '#728afa', '#9388fc', '#a78bfa']
const pool = (count: number) => Array.from({ length: count }, (_, index) => index)

export default function CometCursor() {
  const trail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = trail.current!
    const head = root.querySelector<HTMLElement>('.comet-head')!
    const segments = Array.from(root.querySelectorAll<HTMLElement>('.comet-segment'))
    const sparkles = Array.from(root.querySelectorAll<HTMLElement>('.comet-sparkle'))
    const capability = matchMedia('(hover: hover) and (pointer: fine)')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const points = Array.from({ length: trailSize + 1 }, () => ({ x: 0, y: 0, at: 0 }))
    const bursts: (Animation | undefined)[] = []
    let next = 0
    let count = 0
    let active = 0
    let frame = 0
    let speed = 0
    let sparkle = 0
    let lastSparkle = 0
    let modal = false

    function draw(now: number) {
      frame = 0
      const latest = points[(next - 1 + points.length) % points.length]
      const age = Math.max(0, now - latest.at)
      const life = reduced.matches ? 240 : trailLife
      const length = reduced.matches ? 20 : 26 + speed * 34
      const width = reduced.matches ? 1.9 : 2.3 + speed * .63
      let distance = 0
      let used = 0

      if (count > 1 && age < life) {
        const fade = (1 - age / life) ** 2
        head.style.transform = `translate3d(${latest.x}px, ${latest.y}px, 0)`
        head.style.opacity = String(fade * (reduced.matches ? .36 : .72 + speed * .1))
        for (let i = 1; i < count && distance < length && used < segments.length; i++) {
          const a = points[(next - i + points.length) % points.length]
          const b = points[(next - i - 1 + points.length) % points.length]
          const dx = b.x - a.x
          const dy = b.y - a.y
          const span = Math.hypot(dx, dy)
          const segmentAge = Math.max(age, now - b.at)
          if (segmentAge >= life) break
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
            element.style.width = `${piece + .75}px`
            element.style.backgroundColor = colors[Math.min(colors.length - 1, Math.floor((1 - taper) * colors.length))]
            element.style.transform = `translate3d(${x}px, ${y - .5}px, 0) rotate(${angle}rad) scaleY(${thickness})`
            element.style.opacity = String((1 - segmentAge / life) ** 2 * (.14 + taper * .72))
          }
          distance += drawn
        }
        frame = requestAnimationFrame(draw)
      } else {
        head.style.opacity = '0'
        count = 0
        speed = 0
      }
      while (active > used) segments[--active].style.opacity = '0'
      active = used
    }

    function emit(x: number, y: number, angle: number, now: number) {
      const index = sparkle++ % sparkleCount
      const element = sparkles[index]
      const side = index % 2 ? 1 : -1
      const dx = -Math.cos(angle) * 13 - Math.sin(angle) * 8 * side
      const dy = -Math.sin(angle) * 13 + Math.cos(angle) * 8 * side
      bursts[index]?.cancel()
      element.style.translate = `${x}px ${y}px`
      bursts[index] = element.animate(
        [{ opacity: .62, transform: 'scale(1)' }, { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(.2)` }],
        { duration: 335, easing: 'ease-out' },
      )
      lastSparkle = now
    }

    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || modal || document.hidden) return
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
        } else {
          const velocity = Math.min(2.7, distance / Math.max(elapsed, 6))
          speed += (velocity - speed) * .36
          if (!reduced.matches && speed > 1.15 && now - lastSparkle > 46) emit(last.x, last.y, Math.atan2(dy, dx), now)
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
      head.style.opacity = '0'
      while (active) segments[--active].style.opacity = '0'
      bursts.forEach(animation => animation?.cancel())
    }

    function opened() { modal = true; stop() }
    function closed() { modal = Boolean(document.querySelector('dialog[open]')) }
    function sync() {
      window.removeEventListener('pointermove', move)
      stop()
      if (capability.matches && !document.hidden) window.addEventListener('pointermove', move, { passive: true })
    }

    sync()
    capability.addEventListener('change', sync)
    reduced.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    document.documentElement.addEventListener('pointerleave', stop)
    window.addEventListener('blur', stop)
    window.addEventListener('portfolio:dialog-open', opened)
    window.addEventListener('portfolio:dialog-close', closed)
    return () => {
      capability.removeEventListener('change', sync)
      reduced.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      document.documentElement.removeEventListener('pointerleave', stop)
      window.removeEventListener('blur', stop)
      window.removeEventListener('portfolio:dialog-open', opened)
      window.removeEventListener('portfolio:dialog-close', closed)
      window.removeEventListener('pointermove', move)
      stop()
    }
  }, [])
  return <div ref={trail} className="comet-cursor" aria-hidden="true">
    {pool(trailSize).map(index => <i className="comet-segment" key={index} />)}
    {pool(sparkleCount).map(index => <i className="comet-sparkle" key={index} />)}
    <i className="comet-head" />
  </div>
}
