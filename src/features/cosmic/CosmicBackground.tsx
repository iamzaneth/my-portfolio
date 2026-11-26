import { useEffect, useRef } from 'react'
import { chapters, type ChapterId } from '@/features/chapters/chapters'
import { figures } from './constellations'
import './cosmic.css'

const placements = [
  { figure: figures.home, transform: 'translate(30 80) scale(.55)' },
  { figure: figures.about, transform: 'translate(1090 600) scale(.65)' },
  { figure: figures.toolkit, transform: 'translate(1180 70) scale(.53)' },
  { figure: figures.projects, transform: 'translate(40 590) scale(.65)' },
  { figure: figures.contact, transform: 'translate(785 25) scale(.53)' },
].map(({ figure, transform }) => {
  const points = new Map(figure.stars.map(star => [star.id, star]))
  const path = figure.connections.map(([start, finish]) => {
    const a = points.get(start)!, b = points.get(finish)!
    return 'M' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + 'L' + b.x.toFixed(1) + ' ' + b.y.toFixed(1)
  }).join('')
  return { figure, transform, path }
})

let seed = 382919
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

const stars = Array.from({ length: 210 }, (_, index) => ({
  x: Math.round(random() * 1440),
  y: Math.round(random() * 900),
  radius: index % 16 === 0 ? 1.35 : 0.4 + random() * .65,
  opacity: .19 + random() * .57,
}))

export default function CosmicBackground({ chapter }: { chapter: ChapterId }) {
  const sky = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = sky.current!
    function visibility() { element.dataset.paused = String(document.hidden) }
    visibility()
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])
  return <div ref={sky} className="cosmic-background" data-theme={chapter} aria-hidden="true">
    {chapters.map(({ id }) => <div className="cosmic-atmosphere" key={id} data-atmosphere={id} data-active={chapter === id} />)}
    <svg className="cosmic-stars" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" focusable="false">
      {stars.map(({ x, y, radius, opacity }, index) => <circle key={index} cx={x} cy={y} r={radius} fillOpacity={opacity} />)}
      <g className="cosmic-constellations">
        {placements.map(({ figure, path, transform }) => <g key={figure.id} transform={transform}>
          <path d={path} />
          {figure.stars.map(star => <circle key={star.id} cx={star.x} cy={star.y} r={star.emphasis === 'primary' ? 2.7 : 1.65} />)}
        </g>)}
      </g>
    </svg>
    <div className="cosmic-meteors"><i /><i /><i /></div>
  </div>
}
