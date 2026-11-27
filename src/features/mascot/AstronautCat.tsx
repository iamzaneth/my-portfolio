import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useActivity } from '@/hooks/useActivity'
import { animateCat } from './animateCat'
import { catAtlas } from './catSprites'
import { createCatDrift } from './createCatDrift'
import atlasUrl from './astronaut-atlas.png'
import './mascot.css'

const atlasStyle = {
  '--atlas-columns': catAtlas.columns,
  '--atlas-rows': catAtlas.rows,
  backgroundImage: `url("${atlasUrl}")`,
} as CSSProperties

export function AstronautCat() {
  const position = useRef<HTMLButtonElement>(null)
  const float = useRef<HTMLSpanElement>(null)
  const sprite = useRef<HTMLSpanElement>(null)
  const animation = useRef<ReturnType<typeof animateCat> | null>(null)
  const drift = useRef<ReturnType<typeof createCatDrift> | null>(null)
  const [ready, setReady] = useState(false)
  const visible = useActivity(position)
  const active = visible && ready

  useEffect(() => {
    let mounted = true
    const image = new Image()
    image.src = atlasUrl
    image.decode().then(() => { if (mounted) setReady(true) }, () => {})
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    if (!active || !position.current || !float.current || !sprite.current) return
    const motion = drift.current ??= createCatDrift(float.current)
    const pauseDrift = motion.resume()
    const controller = animateCat(position.current, sprite.current, motion.thrust)
    animation.current = controller
    return () => {
      controller.stop()
      pauseDrift()
      animation.current = null
    }
  }, [active])

  return <div className="astronaut-stage">
    <button ref={position} type="button" className="astronaut-position" aria-label="Wave to the astronaut cat"
      onPointerEnter={event => { if (event.pointerType === 'mouse') animation.current?.interact('curious') }}
      onClick={() => animation.current?.interact('wave')}>
      <span className="astronaut-reveal" aria-hidden="true" data-enter>
        <span ref={float} className="astronaut-float">
          <span ref={sprite} className="astronaut-sprite" style={atlasStyle} />
        </span>
      </span>
    </button>
  </div>
}
