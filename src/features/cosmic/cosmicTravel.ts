export type WorldPosition = { x: number; y: number; z: number }

export const chapterDepth = 146

const destinations: readonly WorldPosition[] = [
  { x: 0, y: 0, z: 0 },                   // Home
  { x: 10, y: -4, z: chapterDepth },      // About
  { x: 20, y: -8, z: chapterDepth * 2 },  // Toolkit
  { x: 30, y: -12, z: chapterDepth * 3 }, // Projects
  { x: 40, y: -16, z: chapterDepth * 4 }, // Contact
]

export const lerp = (from: number, to: number, fraction: number) => from + (to - from) * fraction
export const unit = (value: number) => Math.max(0, Math.min(1, value))
export function fadeBetween(start: number, end: number, value: number) {
  const t = unit((value - start) / (end - start))
  return t * t * (3 - 2 * t)
}

export function worldPosition(position: number): WorldPosition {
  const stop = Math.max(0, Math.min(destinations.length - 1, position))
  const index = Math.floor(stop)
  const a = destinations[index]
  const b = destinations[index + 1] ?? a
  const t = stop - index
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) }
}

type TravelSample = { position: number; moving: boolean }

export function createCosmicMotion() {
  let current: TravelSample = { position: 0, moving: false }
  const listeners = new Set<(sample: TravelSample) => void>()
  return {
    get current() { return current },
    publish(position: number, moving = false) {
      if (position === current.position && moving === current.moving) return
      current = { position, moving }
      listeners.forEach(listener => listener(current))
    },
    subscribe(listener: (sample: TravelSample) => void) {
      listeners.add(listener)
      listener(current)
      return () => { listeners.delete(listener) }
    },
  }
}

export type CosmicMotion = ReturnType<typeof createCosmicMotion>

export function scrollPosition(y: number, stops: readonly number[], viewport: number) {
  for (let i = 1; i < stops.length; i++) {
    const distance = stops[i] - y
    if (distance <= 0) continue
    const span = Math.max(1, Math.min(viewport, stops[i] - stops[i - 1]))
    return i - 1 + unit(1 - distance / span)
  }
  return stops.length - 1
}

// Bridge a cancelled drive to the nearest chapter stops on either side.
export function anchorNativeScroll(y: number, position: number, stops: readonly number[], viewport: number) {
  const native = scrollPosition(y, stops, viewport)
  if (Math.abs(native - position) < .002) return
  const lower = Math.max(0, Math.min(Math.ceil(native) - 1, Math.floor(position)))
  const upper = Math.min(stops.length - 1, Math.max(Math.floor(native) + 1, Math.ceil(position)))
  return (nextY: number) => {
    if (nextY === y) return position
    const boundary = nextY < y ? lower : upper
    const edgeY = stops[boundary]
    const distance = edgeY - y
    const t = distance === 0 ? 1 : (nextY - y) / distance
    if (t >= 1) return
    return lerp(position, boundary, unit(t))
  }
}
