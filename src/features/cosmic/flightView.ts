import { voyagePosition } from '../chapters/flightPath.ts'

const heading = voyagePosition(1)

export function flightView(position: number, width: number, height: number, compact: boolean) {
  const world = voyagePosition(position)
  const distance = compact ? .86 : 1
  const centerX = width * .52, centerY = height * .47
  return {
    x: world.x * distance,
    y: world.y * distance,
    z: world.z * distance,
    travelScale: distance,
    centerX, centerY,
    // The flight path has a slight lateral component. Project its vanishing
    // point so the star trails follow the true direction of the camera.
    focusX: centerX + width * .5 * heading.x / heading.z,
    focusY: centerY + height * .5 * heading.y / heading.z,
    width, height,
  }
}

export type FlightView = ReturnType<typeof flightView>
