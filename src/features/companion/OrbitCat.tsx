import { useEffect, useRef } from 'react'
import { createOrbitView, orbitSize } from './render/orbitView'
import { Companion, type Point } from './simulation/companion'
import { exitTarget, PointerTracker } from './simulation/pursuit'
import { clamp } from './spatialMath'
import './orbit.css'

const pointerScale = () => innerWidth < 768 ? .9 : 1.1
const interactive = 'a,button,input,select,textarea,dialog,[role="button"],[contenteditable]'

export default function OrbitCat() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const events = new AbortController()
    const options = { signal: events.signal, passive: true }
    const surface = createOrbitView(ref.current!, events.signal, schedule)
    if (!surface) return
    const view = surface
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const tracker = new PointerTracker()
    let cat = new Companion()
    let frame = 0, last = 0, restTimer = 0
    let pointer: Point | null = null
    let wakingAt: Point | null = null
    let modal = !!document.querySelector('dialog[open]')
    let touchUntil = 0
    let exiting = false

    function hide() {
      cancelAnimationFrame(frame)
      clearTimeout(restTimer)
      frame = last = touchUntil = restTimer = 0
      pointer = wakingAt = null
      exiting = false
      tracker.reset()
      view.hide()
    }

    function schedule() {
      if (!pointer || frame || events.signal.aborted) return
      clearTimeout(restTimer)
      frame = requestAnimationFrame(tick)
    }

    function tick(now: number) {
      frame = 0
      if (!pointer || modal || document.hidden || reduced.matches || (touchUntil && now > touchUntil)) {
        hide()
        return
      }
      const dt = last ? clamp((now - last) / 1000, .001, .075) : 1 / 60
      last = now
      const goal = exiting
        ? exitTarget(cat, pointer, innerWidth, innerHeight, orbitSize)
        : tracker.follow(cat, pointer, dt, innerWidth, innerHeight)
      cat.step(dt, goal, pointerScale())
      if (exiting) {
        const half = orbitSize / 2
        const x = cat.displayX, y = cat.displayY
        if (x + half <= 0 || x - half >= innerWidth || y + half <= 0 || y - half >= innerHeight) {
          hide()
          return
        }
      }
      view.draw(cat, pointer, dt)
      // Pointer events cancel the idle wait and request the very next frame.
      if (!cat.action && cat.idle > 1 && cat.speed < 4) restTimer = window.setTimeout(schedule, cat.sleep > .95 ? 40 : 24)
      else schedule()
    }

    function target(event: PointerEvent) {
      if (modal || reduced.matches || document.documentElement.hasAttribute('data-entry-loading')) return false
      const next = { x: event.clientX, y: event.clientY }
      if (!pointer || exiting) {
        const mouse = event.pointerType==='mouse'
        cat = tracker.start(next,pointerScale(),innerWidth,innerHeight,mouse,exiting && mouse ? cat : undefined)
        exiting = false
        void view.prepare()
      } else if (cat.sleep>.5 && !cat.action && event.type==='pointermove') {
        wakingAt ??= pointer
        const distance = Math.hypot(next.x-wakingAt.x,next.y-wakingAt.y)
        if (distance<.5) return false
        if (distance<26) cat.play('wake')
      }
      if (wakingAt && (cat.action!=='wake' || Math.hypot(next.x-wakingAt.x,next.y-wakingAt.y)>26)) {
        if (cat.action === 'wake') cat.stopAction()
        wakingAt = null
      }
      pointer = next
      const overControl = (event.target as Element | null)?.closest?.(interactive)
      view.point(!overControl, event.pointerType === 'mouse')
      schedule()
      return true
    }
    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || !target(event)) return
      touchUntil = 0
      if (!event.buttons) cat.stroke(event.clientX, performance.now(), event.clientY)
    }
    function press(event: PointerEvent) {
      // Only completed primary clicks and taps trigger a swat. The other
      // buttons are reserved for Orbit at the start of the press.
      if (event.type==='pointerdown') {
        if (event.pointerType!=='mouse' || (event.button!==1 && event.button!==2)) return
      } else if (event.button!==0) return
      if (event.pointerType === 'touch') {
        if ((event.target as Element).closest(interactive)) return
        if (pointer && Math.hypot(event.clientX - cat.displayX, event.clientY - cat.displayY) < 65 && !reduced.matches) {
          touchUntil = performance.now() + 2800
          cat.play('purr')
          schedule()
          return
        }
        touchUntil = performance.now() + 2400
      }
      if (target(event)) {
        cat.paw = event.button===1 ? 0 : event.button===2 ? -1 : 1
        cat.play('pounce', { x:event.clientX, y:event.clientY })
      }
    }
    function meow(event: MouseEvent | KeyboardEvent) {
      if (modal || reduced.matches || !pointer || exiting) return
      if (event instanceof KeyboardEvent && !/Volume(Up|Down|Mute)$/.test(event.key || event.code)) return
      if (event instanceof MouseEvent && (event.target as Element).closest(interactive)) return
      cat.play('meow')
      schedule()
    }
    function leave(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || !pointer || exiting || touchUntil) return
      exiting = true
      view.point(false, false)
      wakingAt = null
      cat.stopAction()
      schedule()
    }
    window.addEventListener('scroll', view.measure, options)
    window.addEventListener('resize', view.measure, options)
    window.addEventListener('pointerover', event => {
      if (event.pointerType === 'mouse' && !reduced.matches) void view.prepare()
    }, { ...options, once: true })
    window.addEventListener('pointermove', move, options)
    window.addEventListener('pointerdown', press, { ...options, capture: true })
    window.addEventListener('pointerup', press, options)
    window.addEventListener('keydown', meow, options)
    window.addEventListener('dblclick', meow, options)
    window.addEventListener('blur', () => { if (!exiting) hide() }, options)
    document.documentElement.addEventListener('pointerleave', leave, options)
    document.addEventListener('visibilitychange', hide, options)
    reduced.addEventListener('change', hide, options)
    window.addEventListener('portfolio:dialog-open', () => { modal = true; hide() }, options)
    window.addEventListener('portfolio:dialog-close', () => { modal = !!document.querySelector('dialog[open]'); hide() }, options)
    view.measure()
    return () => {
      events.abort()
      hide()
    }
  }, [])
  return <div className="orbit-cat" ref={ref} style={{ width: orbitSize, height: orbitSize }} aria-hidden="true" hidden>
    <canvas key="effects" /><canvas key="model" /><i hidden />
  </div>
}
