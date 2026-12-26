import { useEffect, useRef } from 'react'
import { drawCat } from './draw'
import { createOrbitRenderer } from './renderer'
import { clamp, Companion } from './motion'
import { PointerTracker } from './pursuit'
import './orbit.css'

const size = 252
const baseline = 168
const pointerScale = () => innerWidth<768 ? .9 : 1.1

export default function OrbitCat() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const [overlay, model] = canvas.querySelectorAll('canvas')
    const laser = canvas.querySelector('i')!
    const context = overlay.getContext('2d')
    if (!context) return
    const ctx = context
    let renderer = createOrbitRenderer(model)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let cat = new Companion()
    const tracker = new PointerTracker()
    const events = new AbortController()
    const options = { signal: events.signal, passive: true }
    let frame = 0, last = 0, ratio = 1
    let pointer: { x: number, y: number } | null = null
    let modal = false, touchUntil = 0
    let overContent: boolean | undefined
    let pressAt: { x: number, y: number, time: number } | null = null
    let wakingAt: { x: number, y: number } | null = null
    let lastWheel = -Infinity
    const interactive = 'a,button,input,select,textarea,dialog,[role="button"],[contenteditable]'

    function hide() {
      cancelAnimationFrame(frame)
      frame = last = touchUntil = 0
      pointer = null
      canvas.hidden = true
      overContent = undefined
      tracker.reset()
      laser.hidden = true
      delete canvas.dataset.pointing
      delete laser.dataset.yarn
      pressAt = wakingAt = null
    }

    function schedule() {
      if (pointer && !frame) frame = requestAnimationFrame(tick)
    }
    function measure() {
      overContent = undefined
      const density = Math.min(Math.max(1.5, devicePixelRatio), 2)
      ratio = density
      if (overlay.width !== Math.round(size * density)) {
        overlay.width = overlay.height = model.width = model.height = Math.round(size * ratio)
      }
      schedule()
    }
    // Sample once when Orbit settles, and again if the page moves underneath.
    function coversContent(x: number, y: number) {
      return [18, 42].some(offset => document.elementFromPoint(x, y - offset)
        ?.closest('a,button,h1,h2,h3,h4,p,li,code,summary,[role="button"]'))
    }
    function tick(now: number) {
      frame = 0
      if (!pointer || modal || document.hidden || reduced.matches || (touchUntil && now > touchUntil)) {
        hide()
        return
      }
      const resting = !cat.action && cat.idle > 1.5 && cat.speed < 1
      if (last && resting && now - last < 32) {
        schedule()
        return
      }
      const dt = last ? clamp((now - last) / 1000,.001,.05) : 1/60
      last = now
      canvas.hidden = false
      if (pressAt && now-pressAt.time>570 && !laser.dataset.yarn && !cat.action) cat.play('loading')
      if (laser.dataset.yarn && !cat.action) cat.play('stretch')
      if (cat.action==='roll' && cat.progress>.93 && now-lastWheel<150) cat.progress=.12
      const goal = tracker.follow(cat,pointer,dt,innerWidth,innerHeight)
      cat.step(dt,goal.x,goal.y,pointerScale(),goal.heading,goal.backing)
      if (Math.abs(Math.sin(cat.yaw))>.14) cat.facing = Math.sign(Math.sin(cat.yaw))
      const px = cat.x, py = cat.y
      const lookX = Math.sin(goal.heading-cat.yaw)
      const lookY = clamp(1-Math.hypot(pointer.x-px,pointer.y-py)/135,0,1)*(1-cat.sit*.85)
      canvas.style.transform = 'translate3d(' + (px - size/2) + 'px,' + (py - baseline) + 'px,0)'
      laser.style.transform = 'translate3d(' + (pointer.x - px + size/2) + 'px,' + (pointer.y - py + baseline) + 'px,0)'
      if (cat.idle > 1) overContent ??= coversContent(px, py)
      else overContent = undefined
      canvas.style.opacity = overContent ? '.32' : '1'
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, size, size)
      ctx.translate(size/2, baseline)
      ctx.scale(cat.scale, cat.scale)
      drawCat(ctx, cat, renderer ? lookX : lookX * cat.facing, lookY, !!renderer)
      renderer?.draw(cat, lookX, lookY, size, baseline)
      schedule()
    }
    function target(event: PointerEvent) {
      if (modal || reduced.matches || document.documentElement.hasAttribute('data-entry-loading')) return false
      const next = { x: event.clientX, y: event.clientY }
      if (!pointer) cat = tracker.start(next,pointerScale(),innerWidth,innerHeight)
      if (pointer && cat.sleep>.5 && !cat.action && event.type==='pointermove') {
        wakingAt ??= pointer
        const distance = Math.hypot(next.x-wakingAt.x,next.y-wakingAt.y)
        if (distance<5) return false
        if (distance<26) cat.play('wake')
      }
      if (wakingAt && (cat.action!=='wake' || Math.hypot(next.x-wakingAt.x,next.y-wakingAt.y)>26)) {
        if (cat.action==='wake') {
          cat.action = null
          cat.progress = 0
        }
        wakingAt = null
      }
      pointer = next
      laser.hidden = !!(event.target as Element | null)?.closest?.(interactive)
      if (!laser.hidden && event.pointerType==='mouse') canvas.dataset.pointing = ''
      else delete canvas.dataset.pointing
      schedule()
      return true
    }
    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || !target(event)) return
      touchUntil = 0
      if (pressAt && event.buttons===1 && Math.hypot(event.clientX-pressAt.x,event.clientY-pressAt.y)>9) {
        laser.dataset.yarn = 'true'
        if (cat.action!=='stretch') cat.play('stretch')
        return
      }
      cat.stroke(event.clientX, performance.now(), event.clientY)
    }
    function press(event: PointerEvent) {
      // Native scrolling cancels pointerup, so only completed taps summon Orbit.
      if ((event.pointerType === 'touch') !== (event.type === 'pointerup')) return
      if (event.pointerType === 'touch') {
        if ((event.target as Element).closest(interactive)) return
        if (pointer && Math.hypot(event.clientX - cat.x, event.clientY - cat.y + 50) < 65 && !reduced.matches) {
          touchUntil = performance.now() + 2800
          cat.play('purr')
          schedule()
          return
        }
        touchUntil = performance.now() + 2400
      }
      if (target(event)) {
        if (event.button===0 && event.pointerType==='mouse' && !laser.hidden &&
          !(event.target as Element).closest('p,h1,h2,h3,h4,li,code')) {
          pressAt = {x:event.clientX,y:event.clientY,time:performance.now()}
        }
        cat.paw = event.button === 1 ? 0 : event.button === 2 ? -1 : 1
        cat.play('pounce')
      }
    }
    // Browsers start autoscroll on mousedown, open links on auxclick
    // and show the context menu at different points in a right click.
    function reservePawButtons(event: MouseEvent) {
      if (modal || reduced.matches || document.documentElement.hasAttribute('data-entry-loading')) return
      if ('pointerType' in event && event.pointerType !== 'mouse') return
      if (event.button === 1 || event.button === 2) event.preventDefault()
    }
    function release() {
      if (cat.action==='loading') {
        cat.action = null
        cat.progress = 0
      }
      if (laser.dataset.yarn && cat.action==='stretch') cat.progress = Math.max(.82,cat.progress)
      pressAt = null
      delete laser.dataset.yarn
    }
    function wheel(event: WheelEvent) {
      if (!pointer || modal || event.ctrlKey || reduced.matches) return
      lastWheel = performance.now()
      if (cat.action!=='roll') {
        cat.rollDirection = Math.sign(event.deltaY || event.deltaX) || 1
        cat.play('roll')
      }
    }
    function meow(event: MouseEvent | KeyboardEvent) {
      if (modal || reduced.matches || !pointer) return
      if (event instanceof KeyboardEvent && !/Volume(Up|Down|Mute)$/.test(event.key || event.code)) return
      if (event instanceof MouseEvent && (event.target as Element).closest(interactive)) return
      cat.play('meow')
    }
    function leave(event: PointerEvent) {
      if (event.pointerType === 'mouse') hide()
    }
    window.addEventListener('scroll', measure, options)
    window.addEventListener('resize', measure, options)
    window.addEventListener('pointermove', move, options)
    window.addEventListener('pointerdown', press, options)
    for (const event of ['mousedown','auxclick','contextmenu'] as const) {
      window.addEventListener(event, reservePawButtons, { capture: true, signal: events.signal })
    }
    window.addEventListener('pointerup', press, options)
    window.addEventListener('pointerup', release, options)
    window.addEventListener('pointercancel', release, options)
    window.addEventListener('keydown', meow, options)
    window.addEventListener('dblclick', meow, options)
    window.addEventListener('wheel', wheel, options)
    model.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      renderer = null
      schedule()
    }, { signal: events.signal })
    model.addEventListener('webglcontextrestored', () => {
      renderer = createOrbitRenderer(model)
      schedule()
    }, options)
    window.addEventListener('blur', hide, options)
    document.documentElement.addEventListener('pointerleave', leave, options)
    document.addEventListener('visibilitychange', hide, options)
    reduced.addEventListener('change', hide, options)
    window.addEventListener('portfolio:dialog-open', () => { modal = true; hide() }, options)
    window.addEventListener('portfolio:dialog-close', () => { modal = !!document.querySelector('dialog[open]'); hide() }, options)
    measure()
    return () => {
      events.abort()
      renderer?.dispose()
      cancelAnimationFrame(frame)
    }
  }, [])
  return <div className="orbit-cat" ref={ref} aria-hidden="true" hidden>
    <i hidden /><canvas /><canvas />
  </div>
}
