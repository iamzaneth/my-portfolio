import type { FlightView } from './flightView'
export type CosmicPlane = { x: number; y: number; z: number; width: number; height: number }
// Deliberately oversized finite world planes. Transparent boundaries remain
// outside the whole route, even at its closest point and on portrait displays.
export const cosmicPlanes: readonly CosmicPlane[] = [
  // Preserve the launch projection while keeping the galaxy remote over the
  // longer route. Foreground planes retain their original world coordinates.
  { x: 0, y: 0, z: 38, width: 88 * 38 / 26, height: 82 * 38 / 26 },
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

const unit = (value: number) => Math.max(0, Math.min(1, value))
function smooth(from: number, to: number, value: number) {
  const t = unit((value - from) / (to - from))
  return t * t * (3 - 2 * t)
}

// Native scroll can start before the first chapter transition. Give the
// foreground some parallax there without moving it on tall reading pages.
export function planetRoute(position: number, reading: number) {
  const travel = position + unit(reading) * .65 * unit(1 - position)
  const flyby = unit((travel - 1) / 2)
  return {
    ascent: 1 - (1 - unit(travel / 1.55)) ** 2,
    // Dim the rim before About's text crosses it, then let it trail away.
    daylight: (1 - .76 * smooth(0, .31, travel)) * (1 - smooth(.04, 1.46, travel)),
    moon: unit(travel / 1.55),
    moonlight: 1 - smooth(.27, 1.35, travel),
    flyby,
    crescent: smooth(1, 1.9, travel) * (1 - smooth(2.04, 3, travel)),
    arrival: smooth(2.75, 4, travel),
  }
}
