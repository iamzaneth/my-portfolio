import type { FlightView } from './flightView'
import galacticUrl from './textures/galactic.webp'
import filamentUrl from './textures/filaments.webp'
import veilUrl from './textures/veil.webp'

import { cosmicPlanes, projectCosmicPlane } from './cosmicProjection'
import galacticSmallUrl from './textures/galactic-small.webp'
import filamentSmallUrl from './textures/filaments-small.webp'
import veilSmallUrl from './textures/veil-small.webp'

export function createCosmicEnvironment(invalidate: () => void) {
  let disposed = false
  const compact = matchMedia('(max-width: 1023px), (pointer: coarse)').matches
  const urls = compact ? [galacticSmallUrl, filamentSmallUrl, veilSmallUrl] : [galacticUrl, filamentUrl, veilUrl]
  const images = urls.map(url => {
    const image = new Image()
    image.src = url
    image.decode().then(() => { if (!disposed) invalidate() }, () => {})
    return image
  })
  return {
    draw(context: CanvasRenderingContext2D, view: FlightView, index: number) {
      const image = images[index]
      if (!image.complete || !image.naturalWidth) return
      const p = projectCosmicPlane(cosmicPlanes[index], view)
      context.globalAlpha = 1
      context.drawImage(image, p.x, p.y, p.width, p.height)
    },
    dispose() { disposed = true },
  }
}
