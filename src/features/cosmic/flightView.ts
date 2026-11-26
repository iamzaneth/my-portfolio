import { voyagePosition } from '@/features/chapters/flightPath'

export function flightView(position: number, width: number, height: number, compact: boolean, reduced: boolean) {
  const world = voyagePosition(position)
  const distance = reduced ? .18 : compact ? .62 : 1
  return {
    x: world.x * distance,
    y: world.y * distance,
    z: world.z * distance,
    centerX: width * .52,
    centerY: height * .47,
    width, height,
  }
}

export type FlightView = ReturnType<typeof flightView>
