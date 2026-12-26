import { chapterDistance } from '../chapters/flightPath.ts'
import type { FlightView } from './flightView'
export type CosmicPlane = { x: number; y: number; z: number; width: number; height: number }
// Deliberately oversized finite world planes. Transparent boundaries remain
// outside the whole route, even at its closest point and on portrait displays.
export const cosmicPlanes: readonly CosmicPlane[] = [
  // Preserve the opening shot. The foreground veil grows more than four
  // times across the route, while the distant arm barely moves.
  { x: 0, y: 0, z: 58, width: 88 * 58 / 26, height: 82 * 58 / 26 },
  { x: 1.2, y: -.72, z: 25.92, width: 96, height: 86.4 },
  { x: -1, y: .5, z: 18.5, width: 72.5, height: 65 },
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

// Anchor each encounter a little way ahead of its station. Limit the
// visibility range so that there is open space between successive worlds.
export const planets = [
  { name: 'arrival-horizon', station: 4, ahead: .662, x: 1.28, y: 1.30, size: 1.32, haze: 2.54, near: .17, light: .87 },
  { name: 'violet-world', station: 3, ahead: 1.32, x: 1.64, y: -.85, size: 1.32, haze: 3.12, near: .65, light: .84 },
  { name: 'passing-crescent', station: 2, ahead: 1.086, x: -.94, y: .14, size: 1.08, haze: 3.1, near: .61, light: .72 },
  { name: 'distant-moon', station: 1, ahead: 1.48, x: -1.29, y: -.72, size: 1.48, haze: 3.28, near: .66, light: .82 },
  { name: 'ringed-world', station: 0, ahead: 2.12, x: 1.36, y: -.92, size: 2.12, haze: 4, near: 1.02, light: 1 },
  { name: 'departure-horizon', station: 0, ahead: 1.3, x: -.052, y: .988, size: 1.3, haze: 3, near: .88, light: 1 },
] as const

const portraitOffsets: Record<typeof planets[number]['name'], [number, number]> = {
  'departure-horizon': [0, 0],
  'ringed-world': [.23, -.31],
  'distant-moon': [.09, .8],
  'passing-crescent': [0, 0],
  'violet-world': [.05, .54],
  'arrival-horizon': [.25, .24],
}

export function projectPlanet(planet: typeof planets[number], view: FlightView) {
  const depth = (planet.station * chapterDistance + planet.ahead) * view.travelScale - view.z
  const distance = depth / view.travelScale
  if (distance <= planet.near || distance >= planet.haze) return null
  const approach = 1 - smooth(planet.haze - 1.36, planet.haze, distance)
  const exit = smooth(planet.near, Math.min(planet.ahead, planet.near + .48), distance)
  // On a portrait screen the text uses most of the width. Frame the moons
  // farther out and keep the glow away from the centre column.
  const portrait = 1 - smooth(.52, 1.35, view.width / view.height)
  const framing = portraitOffsets[planet.name]
  const x = planet.x + portrait * framing[0]
  const y = planet.y + portrait * framing[1]
  return {
    x: view.centerX + (x * view.travelScale - view.x) * view.width * .5 / depth,
    y: view.centerY + (y * view.travelScale - view.y) * view.height * .5 / depth,
    scale: planet.size / distance,
    opacity: planet.light * approach * exit * (planet.name === 'departure-horizon' ? 1 : 1 - .45 * portrait),
  }
}
