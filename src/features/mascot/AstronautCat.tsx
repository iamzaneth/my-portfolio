import { useEffect, useRef } from 'react'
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
  const interact = useRef<((next: 'curious' | 'wave') => void) | null>(null)

  useEffect(() => {
    const button = position.current!, surface = canvas.current!, backup = fallback.current!
    const compact = matchMedia('(max-width: 767px), (pointer: coarse)')
    const drift = createCatDrift()
    const locomotion = createCatLocomotion(), mixer = createCatPoseMixer()
    let frame = 0, last = 0, time = 0, spriteFrame = 0, stopped = false
    let width = 0, height = 0
    let renderer: ReturnType<typeof createCatRenderer> = null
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
      renderer?.render(articulated, spatial.orientation, spatial.position.z)
      if (!renderer) {
        const column = spriteFrame % catAtlas.columns, row = Math.floor(spriteFrame / catAtlas.columns)
        backup.style.backgroundPosition = `${column / (catAtlas.columns - 1) * 100}% ${row / (catAtlas.rows - 1) * 100}%`
      }
      const p = projectedCatPosition(spatial.position, width, height)
      button.style.transform = `translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,0) scale(${p.scale.toFixed(4)})`
    }
    function tick(now: number) {
      frame = 0
      const dt = last ? (now - last) / 1000 : 0
      // 30 Hz on small/touch devices; simulation still runs in 120 Hz steps.
      if (last && dt < (compact.matches ? 1 / 30 - .001 : 1 / 60 - .002)) {
        frame = requestAnimationFrame(tick); return
      }
      last = now
      const elapsed = Math.min(dt, .12)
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
    function measure() {
      width = button.parentElement!.clientWidth; height = button.parentElement!.clientHeight
      paint()
    }
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    observer?.observe(button.parentElement!)
    if (!observer) window.addEventListener('resize', measure)
    measure()
    interact.current = actions.interact
    actions.setActive(true)
    button.dataset.running = 'true'
    frame = requestAnimationFrame(tick)
    return () => {
      stopped = true; cancelAnimationFrame(frame)
      actions.stop(); renderer?.dispose(); observer?.disconnect()
      window.removeEventListener('resize', measure)
      interact.current = null
    }
  }, [])

  return <div className="astronaut-stage">
    <button ref={position} type="button" className="astronaut-position" aria-label="Wave to the astronaut cat"
      onPointerEnter={event => { if (event.pointerType === 'mouse') interact.current?.('curious') }}
      onClick={() => interact.current?.('wave')}>
      <span className="astronaut-reveal" aria-hidden="true" data-enter>
        <canvas ref={canvas} className="astronaut-volume" width={128} height={128} />
        <span ref={fallback} className="astronaut-sprite" hidden />
      </span>
    </button>
  </div>
}
