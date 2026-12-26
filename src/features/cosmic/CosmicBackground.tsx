import { useEffect, useRef } from 'react'
import { chapters } from '@/features/chapters/chapters'
import { chapterDistance } from '@/features/chapters/flightPath'
import type { ChapterMotion, ChapterMotionSource } from '@/features/chapters/chapterMotion'
import { createStarfield } from './perspectiveStars'
import { flightView, type FlightView } from './flightView'
import { figures } from './constellations'
import { planets, projectPlanet } from './cosmicProjection'
import './cosmic.css'

// Landmarks share the starfield's coordinates. A near landmark can leave
// the viewport, while deeper figures remain visible across several regions.
const placements = [
  { figure: figures.home, x: -1.42, y: -1.02, z: 2.08, size: 1.25, light: .85, horizon: 5, angle: -7 },
  { figure: figures.about, x: 1.84, y: 1.03, z: 2.4, size: 1.61, light: .78, horizon: 5, angle: 5 },
  { figure: figures.toolkit, x: 1.43, y: -1.30, z: 3.1, size: 1.83, light: .75, horizon: 4.42, angle: 8 },
  { figure: figures.projects, x: -1.79, y: 1.31, z: 2.14, size: 1.8, light: .68, horizon: 4.52, angle: -12 },
  { figure: figures.contact, x: .89, y: -1.96, z: 3.56, size: 2.4, light: .73, horizon: 5.62, angle: -4 },
].map((placement, chapter) => {
  const { figure } = placement
  const points = new Map(figure.stars.map(star => [star.id, star]))
  const path = figure.connections.map(([start, finish]) => {
    const a = points.get(start)!, b = points.get(finish)!
    return 'M' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + 'L' + b.x.toFixed(1) + ' ' + b.y.toFixed(1)
  }).join('')
  // Keep each destination's landmark at its authored arrival depth. Once
  // placed it remains fixed in the world, including during reverse travel.
  return { ...placement, z: placement.z + chapter * chapterDistance, path }
})

const fade = (t: number) => Math.max(0, Math.min(1, t))

function projectLandmarks(groups: SVGGElement[], view: FlightView, compact: boolean) {
  const { width, height } = view
  const unit = Math.min(width / 1440, height / 900)
  placements.forEach((placement, index) => {
    const group = groups[index]
    const depth = placement.z - view.z / view.travelScale
    if (depth <= .45) {
      group.style.opacity = '0'
      return
    }
    const x = view.centerX + (placement.x - view.x / view.travelScale) / depth * width * .5
    const y = view.centerY + (placement.y - view.y / view.travelScale) / depth * height * .5
    const scale = unit * Math.min(1.12, placement.size / depth)
    const radius = 160 * scale
    const edge = Math.min(x + radius, width + radius - x, y + radius, height + radius - y)
    // Distance fades reveal deep landmarks on approach and let close groups
    // leave at the edges. Each group keeps the same internal orientation.
    const approach = fade((placement.horizon - depth) / .9)
    const opacity = placement.light * approach * fade(edge / (radius + 1)) * fade((depth - .45) / .6)
      * (compact ? .69 : 1)
    group.style.opacity = opacity.toFixed(3)
    if (opacity <= .005) return
    group.setAttribute('transform',
      `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(4)}) translate(-150 -150)`)
  })
}

export default function CosmicBackground({ motion }: { motion: ChapterMotionSource }) {
  const sky = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = sky.current!
    const art = canvas.current!
    const bodies = planets.map(planet => ({ planet, body: element.querySelector<HTMLElement>('.' + planet.name)! }))
    const lighting = Array.from(element.querySelectorAll<HTMLElement>('.cosmic-atmosphere'))
    const groups = Array.from(element.querySelectorAll<SVGGElement>('.cosmic-landmark'))
    const starfield = createStarfield(art, restore)
    const coarse = matchMedia('(pointer: coarse)')
    const narrow = matchMedia('(max-width: 1023px)')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0
    let height = 0
    let compact = false
    let lastDpr = 0
    let still = false
    let previous: ChapterMotion | undefined

    function projectBodies(view: FlightView, light: number) {
      for (const { planet, body } of bodies) {
        const p = projectPlanet(planet, view)
        // Stop rendering off-route objects, including any orbiting satellites.
        if (!p || p.opacity * light < .001) {
          if (!body.hidden) body.hidden = true
          continue
        }
        if (body.hidden) body.hidden = false
        body.style.opacity = (p.opacity * light).toFixed(4)
        body.style.transform = `translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,0) translate(-50%,-50%) scale(${p.scale.toFixed(5)})`
      }
    }

    function render(sample: ChapterMotion) {
      if (!width || !height || document.hidden) return
      const { position, reading, velocity } = sample
      if (position !== previous?.position) {
        lighting.forEach((layer, index) => {
          const weight = Math.max(0, 1 - Math.abs(index - position))
          if (weight || layer.style.opacity !== '0') layer.style.opacity = String(weight)
        })
        const view = flightView(reduced.matches ? 0 : position, width, height, compact)
        projectBodies(view, reduced.matches ? fade(1 - position) : 1)
        if (previous && reduced.matches) {
          previous = sample
          return
        }
        element.style.setProperty('--voyage-x', `${-view.x * width * .28}px`)
        element.style.setProperty('--voyage-y', `${-view.y * height * .32}px`)
        element.style.setProperty('--voyage-depth', String(view.z / chapterDistance))
        projectLandmarks(groups, view, compact)
        starfield.draw(view, reduced.matches ? 0 : velocity)
      } else if (!reduced.matches && previous.velocity !== velocity) {
        starfield.draw(flightView(position, width, height, compact), velocity)
      }
      if (reading !== previous?.reading) element.style.setProperty('--space-reading', String(reduced.matches ? 0 : reading))
      previous = sample
    }

    function refresh() {
      const nextWidth = art.clientWidth, nextHeight = art.clientHeight
      const nextCompact = narrow.matches || coarse.matches
      if (nextWidth === width && nextHeight === height && nextCompact === compact
          && lastDpr === devicePixelRatio && still === reduced.matches) return
      width = nextWidth
      height = nextHeight
      compact = nextCompact
      lastDpr = devicePixelRatio
      still = reduced.matches
      starfield.resize(width, height, compact)
      previous = undefined
      render(motion.current)
    }
    function restore() {
      if (document.hidden) return
      previous = undefined
      render(motion.current)
    }
    refresh()
    const unsubscribe = motion.subscribe(render)
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(refresh) : null
    observer?.observe(art)
    window.addEventListener('resize', refresh)
    document.addEventListener('visibilitychange', restore)
    coarse.addEventListener('change', refresh)
    reduced.addEventListener('change', refresh)
    return () => {
      unsubscribe()
      starfield.dispose()
      observer?.disconnect()
      window.removeEventListener('resize', refresh)
      document.removeEventListener('visibilitychange', restore)
      coarse.removeEventListener('change', refresh)
      reduced.removeEventListener('change', refresh)
    }
  }, [motion])

  return <div ref={sky} className="cosmic-background" aria-hidden="true">
    <div className="cosmic-lighting">
      {chapters.map(({ id }) => <div className="cosmic-atmosphere" key={id} data-atmosphere={id} />)}
    </div>
    <canvas ref={canvas} className="cosmic-stars" />
    <svg className="cosmic-figures" focusable="false">
      {placements.map(({ figure, path, angle }) => <g key={figure.id} className="cosmic-landmark" data-figure={figure.id}>
        <g transform={`rotate(${angle} 150 150)`}>
          <path d={path} />
          {figure.stars.map(star => <circle key={star.id} cx={star.x} cy={star.y}
            r={star.emphasis === 'primary' ? 3.05 : 1.65} className={star.emphasis === 'primary' ? 'cosmic-primary-star' : undefined} />)}
        </g>
      </g>)}
    </svg>
    <div className="cosmic-planets">
      {planets.map(({ name }) => <div key={name} className={name}>
        {name === 'ringed-world' && <><i /><span /></>}
      </div>)}
    </div>
    <div className="cosmic-meteors"><i /><i /></div>
  </div>
}
