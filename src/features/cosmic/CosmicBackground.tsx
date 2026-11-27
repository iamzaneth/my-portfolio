import { useEffect, useRef } from 'react'
import { chapters, type ChapterId } from '@/features/chapters/chapters'
import { figures } from './constellations'
import { fadeBetween, worldPosition, type CosmicMotion, type WorldPosition } from './cosmicTravel'
import { createStarfield, createView, nearPlane, type SpaceView } from './perspectiveStars'
import './cosmic.css'

const landmarks = [
  { figure: figures.home, x: -103, y: -55, z: 257, size: .67 },
  { figure: figures.about, x: 147, y: 79, z: 350, size: .83 },
  { figure: figures.toolkit, x: -170, y: 86, z: 670, size: .82 },
  { figure: figures.projects, x: 205, y: -106, z: 815, size: .99 },
  { figure: figures.contact, x: -72, y: -126, z: 950, size: 1.02 },
].map(({ figure, ...placement }) => {
  const points = new Map(figure.stars.map(star => [star.id, star]))
  const path = figure.connections.map(([start, finish]) => {
    const a = points.get(start)!, b = points.get(finish)!
    return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`
  }).join('')
  return { ...placement, figure, path }
})

const clouds = [
  { id: 'galaxy', x: -360, y: -115, z: 1620, size: 4.3, light: .76 },
  { id: 'far', x: 335, y: 160, z: 880, size: 2.5, light: .65 },
  { id: 'middle', x: -185, y: 128, z: 666, size: 1.5, light: .53 },
  { id: 'wisp-out', x: 139, y: -34, z: 304, size: .93, light: .43 },
  { id: 'wisp-in', x: 157, y: -51, z: 776, size: 1.25, light: .44 },
]

function project(object: WorldPosition, camera: WorldPosition, view: SpaceView) {
  const depth = object.z - camera.z
  const safeDepth = Math.max(depth, nearPlane)
  return {
    depth,
    x: view.centerX + (object.x - camera.x) * view.focalX / safeDepth,
    y: view.centerY + (object.y - camera.y) * view.focalY / safeDepth,
    perspective: 300 / safeDepth,
  }
}

function animateScene(sky: HTMLDivElement, canvas: HTMLCanvasElement, motion: CosmicMotion) {
  const starfield = createStarfield(canvas)
  const figures = [...sky.querySelectorAll<SVGGElement>('.cosmic-landmark')]
  const nebula = [...sky.querySelectorAll<HTMLElement>('.cosmic-cloud')]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const coarse = matchMedia('(pointer: coarse)')
  let view = createView(0, 0)
  let compact = false
  let lastPosition: number | undefined
  let camera = worldPosition(0)
  let idle: ReturnType<typeof setTimeout>

  function placeScene(position: number) {
    const world = worldPosition(position)
    const range = reduced.matches ? .42 : compact ? .71 : 1
    camera = { x: world.x * range, y: world.y * range, z: world.z * range }

    landmarks.forEach((landmark, index) => {
      const { depth, x, y, perspective } = project(landmark, camera, view)
      const scale = Math.min(1.38, landmark.size * perspective) * Math.min(view.width / 1170, view.height / 830)
      const extent = 150 * scale
      const edge = Math.min(x + extent, view.width + extent - x, y + extent, view.height + extent - y)
      const light = fadeBetween(nearPlane, 152, depth) * (1 - fadeBetween(470, 725, depth))
        * fadeBetween(0, 42, edge)
      const group = figures[index]
      group.style.opacity = String(light * (compact ? .54 : .83))
      group.setAttribute('transform', `translate(${x} ${y}) scale(${scale}) translate(-150 -150)`)
    })

    clouds.forEach((cloud, index) => {
      const { depth, x, y, perspective } = project(cloud, camera, view)
      const scale = Math.min(2.25, cloud.size * perspective)
      const layer = nebula[index]
      layer.style.opacity = String(cloud.light * fadeBetween(55, 148, depth))
      layer.style.transform = `translate3d(${x - view.width * scale / 2}px,${y - view.height * scale / 2}px,0) scale(${scale})`
    })
  }

  function twinkle() {
    if (document.hidden || reduced.matches) return
    starfield?.draw(camera, performance.now(), false, false)
    idle = setTimeout(twinkle, 165)
  }

  function render(position: number, traveling: boolean) {
    clearTimeout(idle)
    if (document.hidden || !view.width || !view.height) return
    if (position !== lastPosition) placeScene(position)
    lastPosition = position
    starfield?.draw(camera, performance.now(), traveling, reduced.matches)
    if (!reduced.matches && starfield) idle = setTimeout(twinkle, traveling ? 95 : 165)
  }

  function refresh() {
    sky.dataset.paused = String(document.hidden)
    if (document.hidden) { clearTimeout(idle); return }
    view = createView(sky.clientWidth, sky.clientHeight)
    compact = view.width <= 767 || coarse.matches
    starfield?.resize(view, compact)
    lastPosition = undefined
    render(motion.current.position, false)
  }

  refresh()
  const unsubscribe = motion.subscribe(({ position, moving }) => render(position, moving))
  window.addEventListener('resize', refresh)
  document.addEventListener('visibilitychange', refresh)
  reduced.addEventListener('change', refresh)
  coarse.addEventListener('change', refresh)
  return () => {
    clearTimeout(idle)
    unsubscribe()
    window.removeEventListener('resize', refresh)
    document.removeEventListener('visibilitychange', refresh)
    reduced.removeEventListener('change', refresh)
    coarse.removeEventListener('change', refresh)
  }
}

export default function CosmicBackground({ chapter, motion }: { chapter: ChapterId; motion: CosmicMotion }) {
  const sky = useRef<HTMLDivElement>(null)
  const art = useRef<HTMLCanvasElement>(null)
  useEffect(() => animateScene(sky.current!, art.current!, motion), [motion])

  return <div ref={sky} className="cosmic-background" data-theme={chapter} aria-hidden="true">
    {chapters.map(({ id }) => <div className="cosmic-atmosphere" key={id} data-atmosphere={id} data-active={chapter === id} />)}
    {clouds.map(({ id }) => <div className="cosmic-cloud" key={id} data-cloud={id}><i /></div>)}
    <canvas ref={art} className="cosmic-stars" />
    <svg className="cosmic-constellations" focusable="false">
      {landmarks.map(({ figure, path }) => <g key={figure.id} className="cosmic-landmark" data-figure={figure.id}>
        <path d={path} />
        {figure.stars.map(star => <circle key={star.id} cx={star.x} cy={star.y}
          r={star.emphasis === 'primary' ? 2.95 : 1.65} data-primary={star.emphasis === 'primary' ? '' : undefined} />)}
      </g>)}
    </svg>
    <div className="cosmic-meteors"><i /><i /><i /></div>
  </div>
}
