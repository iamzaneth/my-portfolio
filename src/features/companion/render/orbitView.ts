import type { Companion, Point } from '../simulation/companion'
import { clamp } from '../spatialMath'
import { drawCat } from './draw'
import { Stardust } from './stardust'

export const orbitSize = 252
const half = orbitSize / 2
type RendererFactory = typeof import('./renderer').createOrbitRenderer

function coversContent(x: number, y: number) {
  return [-15, 0, 22].some(offset => document.elementFromPoint(x, y - offset)
    ?.closest('a,button,h1,h2,h3,h4,p,li,code,summary,[role="button"]'))
}

export function createOrbitView(root: HTMLDivElement, signal: AbortSignal, invalidate: () => void) {
  const [overlay, model] = root.querySelectorAll('canvas')
  const laser = root.querySelector('i')!
  const context = overlay.getContext('2d')
  if (!context) return
  const ctx = context
  const dust = new Stardust()
  let pixels = 0
  let overContent: boolean | undefined
  let loading = false
  let createRenderer: RendererFactory | undefined
  // undefined while waiting for WebGL, null while using the 2D fallback.
  let renderer: ReturnType<RendererFactory> | undefined

  // Fetch the code on first contact, but only allocate a mesh on a visible frame.
  async function prepare() {
    if (loading || renderer !== undefined || createRenderer) return
    loading = true
    try {
      createRenderer = (await import('./renderer')).createOrbitRenderer
    } catch {
      renderer = null
    } finally {
      loading = false
    }
    if (!signal.aborted) invalidate()
  }

  model.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    renderer = null
    invalidate()
  }, { signal })
  model.addEventListener('webglcontextrestored', () => {
    renderer = undefined
    invalidate()
  }, { signal })
  signal.addEventListener('abort', () => renderer?.dispose(), { once: true })

  function measure() {
    pixels = Math.round(orbitSize * clamp(devicePixelRatio, 1.25, 2))
    overContent = undefined
    invalidate()
  }

  function point(visible: boolean, mouse: boolean) {
    laser.hidden = !visible
    root.toggleAttribute('data-pointing', visible && mouse)
  }

  function hide() {
    root.hidden = true
    overContent = undefined
    dust.reset()
    point(false, false)
  }

  function draw(cat: Companion, pointer: Point, dt: number) {
    if (overlay.width !== pixels) overlay.width = overlay.height = model.width = model.height = pixels
    if (renderer === undefined && createRenderer) renderer = createRenderer(model)

    const x = cat.displayX
    const y = cat.displayY
    root.hidden = false
    root.style.transform = `translate3d(${x - half}px,${y - half}px,0)`
    laser.style.transform = `translate3d(${pointer.x - x + half}px,${pointer.y - y + half}px,0)`
    // Sample once when Orbit settles, and again if the page moves underneath.
    if (cat.idle > 1) overContent ??= coversContent(x, y)
    else overContent = undefined
    root.toggleAttribute('data-dim', !!overContent)

    const ratio = pixels / orbitSize
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, orbitSize, orbitSize)
    ctx.translate(half, half)
    ctx.scale(cat.scale, cat.scale)
    dust.draw(ctx, cat, dt)
    const lookX = cat.glance
    const lookY = clamp(cat.nod + cat.gazeY * cat.focus / 135, -1, 1)
    // Keep the laser responsive without flashing the fallback during import.
    if (renderer !== undefined) drawCat(ctx, cat, lookX, lookY, !!renderer)
    renderer?.draw(cat, lookX, lookY, orbitSize)
  }

  return { prepare, measure, point, hide, draw }
}
