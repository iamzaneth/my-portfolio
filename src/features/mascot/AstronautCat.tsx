import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useActivity } from '@/hooks/useActivity'
import { useMotionPreference } from '@/hooks/useMotionPreference'
import { animateCat } from './animateCat'
import { catAtlas } from './catSprites'
import atlasUrl from './astronaut-atlas.png'
import './mascot.css'

const atlasStyle = {
  '--atlas-columns': catAtlas.columns,
  '--atlas-rows': catAtlas.rows,
  backgroundImage: `url("${atlasUrl}")`,
} as CSSProperties

export function AstronautCat() {
  const position = useRef<HTMLButtonElement>(null)
  const sprite = useRef<HTMLSpanElement>(null)
  const animation = useRef<ReturnType<typeof animateCat> | null>(null)
  const [ready, setReady] = useState(false)
  const visible = useActivity(position)
  const reduced = useMotionPreference()
  const active = visible && ready

  useEffect(() => {
    let mounted = true
    const image = new Image()
    image.src = atlasUrl
    image.decode().then(() => { if (mounted) setReady(true) }, () => {})
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    if (!active || !position.current || !sprite.current) return
    const controller = animateCat(position.current, sprite.current, !reduced)
    animation.current = controller
    return () => { controller.stop(); animation.current = null }
  }, [active, reduced])

  return <div className="astronaut-stage">
    <button ref={position} type="button" className="astronaut-position" aria-label="Wave to the astronaut cat"
      data-running={active && !reduced}
      onPointerEnter={event => { if (event.pointerType === 'mouse') animation.current?.interact('curious') }}
      onClick={() => animation.current?.interact('wave')}>
      <span className="astronaut-reveal" aria-hidden="true" data-enter>
        <span className="astronaut-float">
          <span ref={sprite} className="astronaut-sprite" style={atlasStyle} />
        </span>
      </span>
    </button>
  </div>
}
