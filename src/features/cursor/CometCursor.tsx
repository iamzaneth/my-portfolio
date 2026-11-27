import { useEffect, useRef } from 'react'
import './comet.css'

const trailSize = 48
const sparkleCount = 56
const trailLife = 545
const colors = ['#f4faff', '#a5d4ff', '#82a6ff', '#a499ff', '#b394ff']
const dustColors = ['#edf7ff', '#add7ff', '#d9ccff', '#baa6ff']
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
    let dustDistance = 0
    let modal = false

    function draw(now: number) {
      frame = 0
      const latest = points[(next - 1 + points.length) % points.length]
      const age = Math.max(0, now - latest.at)
      const quiet = reduced.matches
      const life = quiet ? 315 : trailLife
      const length = quiet ? 37 + speed * 14 : 52 + speed * 68
      const width = quiet ? 2.35 : 3 + speed * .9
      let distance = 0
      let used = 0

      if (count > 1 && age < life) {
        const fade = (1 - age / life) ** 1.7
        head.style.transform = `translate3d(${latest.x}px, ${latest.y}px, 0)`
        head.style.opacity = String(fade * (quiet ? .64 : Math.min(1, .84 + speed * .06)))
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
            element.style.width = `${piece + 1}px`
            element.style.setProperty('--trail-color', colors[Math.min(colors.length - 1, Math.floor((1 - taper) * colors.length))])
            element.style.transform = `translate3d(${x}px, ${y - .5}px, 0) rotate(${angle}rad) scaleY(${thickness})`
            element.style.opacity = String((1 - segmentAge / life) ** 1.7 * (.16 + taper * .84) * (quiet ? .72 : 1))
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

    function emit(x: number, y: number, directionX: number, directionY: number, quiet: boolean) {
      const index = sparkle++ % sparkleCount
      const element = sparkles[index]
      const wake = quiet ? 3 : 9
      const drift = (Math.random() - .5) * (quiet ? 12 : 31) - directionX * wake
      const drop = quiet ? 10 + Math.random() * 10 : 33 + Math.random() * 40
      const strength = quiet ? .55 : .95
      // The particle keeps some of the travel's direction before falling away.
      function pose(offset: number, opacity: number, scale: number) {
        const dy = drop * offset ** 1.55 - directionY * wake * offset
        return { offset, opacity: opacity * strength, transform: `translate(${drift * offset}px, ${dy}px) scale(${scale})` }
      }
      bursts[index]?.cancel()
      element.style.translate = `${x}px ${y}px`
      element.style.setProperty('--dust-size', `${1.5 + Math.random() * (quiet ? .9 : 1.7)}px`)
      element.style.setProperty('--dust-color', dustColors[index % dustColors.length])
      bursts[index] = element.animate(
        quiet
          ? [pose(0, .75, .8), pose(.22, 1, 1), pose(1, 0, .3)]
          : [pose(0, .58, .82), pose(.17, 1, 1.15), pose(.37, .41, .69), pose(.57, .78, .94), pose(1, 0, .25)],
        { duration: quiet ? 340 + Math.random() * 125 : 560 + Math.random() * 270 },
      )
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
          dustDistance = 0
        } else {
          const velocity = Math.min(2.7, distance / Math.max(elapsed, 6))
          speed += (velocity - speed) * .36
          const quiet = reduced.matches
          dustDistance += distance
          if (dustDistance >= (quiet ? 35 : 12) && now - lastSparkle >= (quiet ? 92 : 32)) {
            const amount = !quiet && speed > .95 ? 2 : 1
            for (let i = 0; i < amount; i++) {
              const along = (i + .4) / amount
              emit(last.x + dx * along, last.y + dy * along, dx / distance, dy / distance, quiet)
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
    {pool(sparkleCount).map(index => <i className="comet-sparkle" data-star={index % 4 === 0 ? '' : undefined} key={index} />)}
    <i className="comet-head" />
  </div>
}
