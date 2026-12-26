import { voyagePosition } from '../chapters/flightPath.ts'

export function flightView(position: number, width: number, height: number, compact: boolean) {
  const world = voyagePosition(position)
  const distance = compact ? .62 : 1
  return {
    x: world.x * distance,
    y: world.y * distance,
    z: world.z * distance,
    travelScale: distance,
    centerX: width * .52,
    centerY: height * .47,
    width, height,
  }
}

export type FlightView = ReturnType<typeof flightView>
