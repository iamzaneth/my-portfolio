import { useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import { Sparkles } from 'lucide-react'
import { profile } from '@/data/profile'
import portrait from '@/assets/avatar-portrait.webp'
import { identityStyle, shellCorners, straightEdges, wellCorners } from './identityGeometry'
import './identity-card.css'

const fields = [
  ['Name', profile.name],
  ['Alias', profile.alias],
  ['Location', profile.location],
  ['Focus', profile.focus],
  ['Approach', profile.approach],
  ['Exploring', profile.exploring],
]

export default function IdentityCard3D() {
  const [flipped, setFlipped] = useState(false)
  const tilt = useRef<HTMLDivElement>(null)
  const photo = useRef<HTMLImageElement>(null)
  const id = useId()
  const flip = () => setFlipped(current => !current)

  // Native lazy loading can fetch the next chapter while still on Home.
  // Start slightly before the card enters the viewport, including on a deep link.
  useEffect(() => {
    const image = photo.current!
    if (typeof IntersectionObserver !== 'function') {
      image.src = portrait
      return
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      image.src = portrait
      observer.disconnect()
    }, { rootMargin: '-1px 0px' })
    observer.observe(image.closest('section') ?? image)
    return () => observer.disconnect()
  }, [])

  function point(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== 'mouse' || !matchMedia('(hover: hover) and (pointer: fine)').matches) return
    // Measure the stable hit area, never the moving solid. No React updates per move.
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1))
    const y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1))
    tilt.current?.style.setProperty('--pointer-x', `${-y * 4}deg`)
    tilt.current?.style.setProperty('--pointer-y', `${x * 5}deg`)
    tilt.current?.style.setProperty('--reflection-x', `${44 + x * 34}%`)
    tilt.current?.style.setProperty('--reflection-y', `${29 + y * 27}%`)
  }

  function resetTilt() {
    tilt.current?.style.removeProperty('--pointer-x')
    tilt.current?.style.removeProperty('--pointer-y')
    tilt.current?.style.removeProperty('--reflection-x')
    tilt.current?.style.removeProperty('--reflection-y')
  }

  return (
    <div className="identity-stage" style={identityStyle} data-flipped={flipped}>
      <div className="identity-aura" aria-hidden="true" />
      <div className="identity-shadow" aria-hidden="true" />
      <div className="identity-float">
        <div className="identity-scene">
          <div className="identity-tilt" ref={tilt}>
            <div className="identity-body" data-flipped={flipped}>
              <div className="identity-shell identity-shell-front" aria-hidden="true" />
              <div className="identity-shell identity-shell-back" aria-hidden="true" />
              <div className="identity-face identity-front" id={`${id}-front`} aria-hidden={flipped} inert={flipped}>
                <div className="identity-portrait">
                  <img ref={photo} width="720" height="964" decoding="async" alt={`Portrait of ${profile.name}`} />
                </div>
                <div className="identity-front-shading" aria-hidden="true" />
                <div className="identity-front-content">
                  <div className="identity-front-top">
                    <span className="identity-brand">{profile.alias.toUpperCase()}<span className="identity-header-dot">.</span></span>
                    <span className="identity-developer">STUDENT</span>
                  </div>
                  <div className="identity-front-bottom">
                    <h3>{profile.name}</h3>
                    <p>{profile.focus}</p>
                  </div>
                </div>
              </div>
              <div className="identity-face identity-back" id={`${id}-back`} aria-hidden={!flipped} inert={!flipped}>
                <div className="identity-header"><span>{profile.alias.toUpperCase()}<span className="identity-header-dot">.</span></span>
                  <span className="identity-header-caption">CREW ID <Sparkles size={14} aria-hidden="true" /></span>
                </div>
                <dl className="identity-fields">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              </div>
              {straightEdges.map(edge => (
                <div key={edge} className={`identity-edge identity-edge-${edge}`} data-edge={edge} aria-hidden="true" />
              ))}
              {shellCorners.map(({ name, style }) => <div key={name} className="identity-edge identity-edge-corner" data-edge={name} style={style} aria-hidden="true" />)}
              {/* Recess walls join each printed face to the protective lip. */}
              {(['front', 'back'] as const).map(side => <div key={side} className={`identity-well-group identity-well-${side}`} aria-hidden="true">
                {straightEdges.map(edge => <div key={edge} className={`identity-well identity-well-${edge}`} />)}
                {wellCorners.map(({ name, style }) => <div key={name} className="identity-well identity-well-corner" style={style} />)}
              </div>)}
            </div>
          </div>
        </div>
      </div>
      {/* A stable, transparent native button covers the card.
          Face content stays semantic sibling content, outside button semantics. */}
      <button className="identity-flip" type="button" aria-label="Flip card: Zaneth identity" aria-pressed={flipped}
        aria-describedby={`${id}-state`} aria-controls={`${id}-front ${id}-back`}
        onClick={flip}
        onPointerUp={event => {
          if (event.pointerType === 'mouse' && (event.button === 1 || event.button === 2)) flip()
        }}
        onPointerMove={point} onPointerLeave={resetTilt} onPointerCancel={resetTilt} onBlur={resetTilt} />
      <span className="sr-only" id={`${id}-state`} role="status">{flipped ? 'Back: personal and technical details.' : 'Front: portrait and identity.'}</span>
    </div>
  )
}
