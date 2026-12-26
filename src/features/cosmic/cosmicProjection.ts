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

// World-space centres along the starfield's flight path. 'size' is the
// distance at which the projected disc matches its authored CSS diameter.
// 'haze' controls visibility at a distance, never the direction of motion.
export const planets = [
  { name: 'arrival-horizon', x: 1.28, y: 1.30, z: 4.49, size: 1.32, haze: 2.8, near: .17, light: .87 },
  { name: 'passing-crescent', x: -.94, y: .14, z: 3, size: 1.08, haze: 2.62, near: .61, light: .72 },
  { name: 'ringed-world', x: 1.36, y: -.92, z: 2.12, size: 2.12, haze: 4, near: 1.02, light: 1 },
  { name: 'departure-horizon', x: -.052, y: .988, z: 1.3, size: 1.3, haze: 3, near: .88, light: 1 },
] as const

export function projectPlanet(planet: typeof planets[number], view: FlightView) {
  // Compress foreground distances along with the shorter mobile route.
  // The distant gas clouds and constellations still move more slowly there.
  const depth = planet.z * view.travelScale - view.z
  const distance = depth / view.travelScale
  if (distance <= planet.near || distance >= planet.haze) return null
  const approach = 1 - smooth(planet.haze - 1.36, planet.haze, distance)
  const exit = smooth(planet.near, Math.min(planet.z, planet.near + .48), distance)
  // On a portrait screen the text uses most of the width. Frame the moons
  // farther out and keep the glow away from the centre column.
  const portrait = 1 - smooth(.52, 1.35, view.width / view.height)
  const ring = planet.name === 'ringed-world'
  const arrival = planet.name === 'arrival-horizon'
  const x = planet.x + portrait * (ring ? .23 : arrival ? .25 : 0)
  const y = planet.y + portrait * (ring ? -.31 : arrival ? .24 : 0)
  return {
    x: view.centerX + (x * view.travelScale - view.x) * view.width * .5 / depth,
    y: view.centerY + (y * view.travelScale - view.y) * view.height * .5 / depth,
    scale: planet.size / distance,
    opacity: planet.light * approach * exit * (planet.name === 'departure-horizon' ? 1 : 1 - .45 * portrait),
  }
}
