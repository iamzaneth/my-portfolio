import type { FlightView } from './flightView'
import { cosmicPlanes, projectCosmicPlane } from './cosmicProjection'
import galacticUrl from './textures/galactic.webp'
import filamentUrl from './textures/filaments.avif'
import veilUrl from './textures/veil.avif'
import galacticSmallUrl from './textures/galactic-small.webp'
import filamentSmallUrl from './textures/filaments-small.avif'
import veilSmallUrl from './textures/veil-small.avif'

export function createCosmicEnvironment(invalidate: () => void) {
  let disposed = false
  let images: HTMLImageElement[] = []
  let loadedWidth = 0
  async function resize(width: number) {
    // A portrait screen needs fewer texels. Keep the large surfaces once
    // loaded, including when rotating a tablet back to portrait.
    const target = width < 768 ? 960 : 1600
    if (loadedWidth >= target) return
    loadedWidth = target
    const urls = target === 960 ? [galacticSmallUrl, filamentSmallUrl, veilSmallUrl] : [galacticUrl, filamentUrl, veilUrl]
    const layers = urls.map(url => {
      const image = new Image()
      image.fetchPriority = 'low'
      image.src = url
      return image
    })
    // Swap the layers as one scene. A missing layer can be skipped independently.
    await Promise.allSettled(layers.map(image => image.decode()))
    if (disposed || loadedWidth !== target) return
    images = layers
    invalidate()
  }
  return {
    resize,
    draw(context: CanvasRenderingContext2D, view: FlightView, index: number) {
      const image = images[index]
      if (!image?.naturalWidth) return
      const p = projectCosmicPlane(cosmicPlanes[index], view)
      context.globalAlpha = 1
      // Only sample the visible portion of each oversized projected plane.
      const sx = image.naturalWidth / p.width, sy = image.naturalHeight / p.height
      context.drawImage(image, -p.x*sx, -p.y*sy, view.width*sx, view.height*sy, 0, 0, view.width, view.height)
    },
    dispose() { disposed = true },
  }
}
