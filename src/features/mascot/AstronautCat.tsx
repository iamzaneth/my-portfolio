import { useEffect, useRef } from 'react'
import { useActivity } from '@/hooks/useActivity'
import { animateCat } from './animateCat'
import { catAtlas, catPoses } from './catSprites'
import { createCatRenderer } from './catRenderer'
import { createCatDrift, projectedCatPosition } from './createCatDrift'
import { createCatLocomotion, createCatPoseMixer } from './catLocomotion'
import { quaternion, radians } from './spatialMath'
import './mascot.css'

export function AstronautCat() {
  const position = useRef<HTMLButtonElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const fallback = useRef<HTMLSpanElement>(null)
  const controller = useRef<{ setActive: (value: boolean) => void; interact: (next: 'curious' | 'wave') => void } | null>(null)
  const visible = useActivity(position)

  useEffect(() => {
    const button = position.current!, surface = canvas.current!, backup = fallback.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const compact = matchMedia('(max-width: 767px), (pointer: coarse)')
    const drift = createCatDrift()
    const locomotion = createCatLocomotion(), mixer = createCatPoseMixer()
    let frame = 0, last = 0, time = 0, spriteFrame = 0, active = false, stopped = false
    let restore: ReturnType<typeof setTimeout> | undefined
    let width = 0, height = 0
    let renderer: ReturnType<typeof createCatRenderer> = null
    const staticOrientation = { ...drift.state.orientation }
    const actions = animateCat(button, next => { spriteFrame = next })
    let articulated = locomotion.advance(0)
    function showFallback() {
      renderer?.dispose(); renderer = null
      surface.hidden = true; backup.hidden = false
      // Load the atlas only on devices that cannot render the isolated model.
      import('./astronaut-atlas.png').then(({ default: url }) => {
        if (stopped) return
        backup.style.backgroundImage = `url("${url}")`
        backup.style.backgroundSize = `${catAtlas.columns * 100}% ${catAtlas.rows * 100}%`
        paint()
      })
    }
    renderer = createCatRenderer(surface, showFallback)
    if (!renderer) showFallback()
    function paint() {
      const spatial = drift.presentation()
      renderer?.render(reduced.matches ? catPoses[spriteFrame] : articulated,
        reduced.matches ? staticOrientation : spatial.orientation, reduced.matches ? 0 : spatial.position.z)
      if (!renderer) {
        const column = spriteFrame % catAtlas.columns, row = Math.floor(spriteFrame / catAtlas.columns)
        backup.style.backgroundPosition = `${column / (catAtlas.columns - 1) * 100}% ${row / (catAtlas.rows - 1) * 100}%`
      }
      const p = reduced.matches ? { x: 0, y: 0, scale: 1 } : projectedCatPosition(spatial.position, width, height)
      button.style.transform = `translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,0) scale(${p.scale.toFixed(4)})`
    }
    function tick(now: number) {
      frame = 0
      if (reduced.matches) { synchronize(); return }
      if (!active || document.hidden) { last = 0; return }
      const dt = last ? (now - last) / 1000 : 0
      // 30 Hz on small/touch devices; simulation still runs in 120 Hz steps.
      if (last && dt < (compact.matches ? 1 / 30 - .001 : 1 / 60 - .002)) {
        frame = requestAnimationFrame(tick); return
      }
      last = now
      const elapsed = dt > .12 ? 0 : dt
      time += elapsed * 1000
      actions.tick(time)
      const sample = actions.sample()
      const base = locomotion.advance(elapsed, !['idle', 'blink', 'doubleBlink'].includes(actions.action))
      articulated = mixer.mix(base, catPoses[sample.from], catPoses[sample.to], sample.progress, actions.action, elapsed)
      drift.advance(elapsed, articulated.jet * .5, articulated.jet > 0
        ? quaternion(radians(articulated.body[0]), radians(articulated.body[1]), radians(articulated.body[2])) : undefined)
      button.dataset.locomotion = locomotion.phase
      paint()
      frame = requestAnimationFrame(tick)
    }
    function synchronize() {
      cancelAnimationFrame(frame); frame = 0; last = 0
      actions.setActive(active && !document.hidden && !reduced.matches)
      button.dataset.running = String(active && !document.hidden && !reduced.matches)
      if (active && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick)
      if (reduced.matches) { spriteFrame = 0; paint() }
    }
    function measure() {
      width = button.parentElement!.clientWidth; height = button.parentElement!.clientHeight
      paint()
    }
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    observer?.observe(button.parentElement!)
    if (!observer) window.addEventListener('resize', measure)
    measure()
    controller.current = {
      setActive(value) { active = value; synchronize() },
      interact(next) {
        if (!active || document.hidden) return
        if (reduced.matches) {
          clearTimeout(restore)
          spriteFrame = next === 'wave' ? 12 : 8; paint()
          restore = setTimeout(() => { spriteFrame = 0; paint() }, 900)
        } else actions.interact(next)
      },
    }
    reduced.addEventListener('change', synchronize)
    document.addEventListener('visibilitychange', synchronize)
    return () => {
      stopped = true; cancelAnimationFrame(frame); clearTimeout(restore)
      actions.stop(); renderer?.dispose(); observer?.disconnect()
      window.removeEventListener('resize', measure)
      reduced.removeEventListener('change', synchronize)
      document.removeEventListener('visibilitychange', synchronize)
      controller.current = null
    }
  }, [])

  useEffect(() => { controller.current?.setActive(visible) }, [visible])

  return <div className="astronaut-stage">
    <button ref={position} type="button" className="astronaut-position" aria-label="Wave to the astronaut cat"
      onPointerEnter={event => { if (event.pointerType === 'mouse') controller.current?.interact('curious') }}
      onClick={() => controller.current?.interact('wave')}>
      <span className="astronaut-reveal" aria-hidden="true" data-enter>
        <canvas ref={canvas} className="astronaut-volume" width={128} height={128} />
        <span ref={fallback} className="astronaut-sprite" hidden />
      </span>
    </button>
  </div>
}
