import type { FlightView } from './flightView'
export type CosmicPlane = { x: number; y: number; z: number; width: number; height: number }
// Deliberately oversized finite world planes. Transparent boundaries remain
// outside the whole route, even at its closest point and on portrait displays.
export const cosmicPlanes: readonly CosmicPlane[] = [
  { x: 0, y: 0, z: 26, width: 88, height: 82 },
  { x: .5, y: -.3, z: 10.8, width: 40, height: 36 },
  { x: -.4, y: .2, z: 7.4, width: 29, height: 26 },
]
export function projectCosmicPlane(plane: CosmicPlane, view: FlightView) {
  const depth = plane.z - view.z
  const width = plane.width * view.width * .5 / depth
  const height = plane.height * view.height * .5 / depth
  return {
    x: view.centerX + (plane.x - view.x) * view.width * .5 / depth - width * .5,
    y: view.centerY + (plane.y - view.y) * view.height * .5 / depth - height * .5,
    width, height,
  }
}
