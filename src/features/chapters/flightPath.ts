// Distance between stops in the same world units as the star fields.
export const chapterDistance = 3.6

// Each chapter is one more interval along the same route. Fractional
// positions describe the same point for wheel, touch, and direct navigation.
export function voyagePosition(chapter: number) {
  return {
    x: .13 * chapter,
    y: -.04 * chapter,
    z: chapterDistance * chapter,
  }
}

// Map a native scroll to the same route as the chapter controls. A short
// chapter uses its full height. On longer pages the camera keeps creeping
// forward while reading and covers most of the distance in the last screen.
export function scrollProgress(offset: number, length: number, viewport: number) {
  if (length <= 0 || viewport <= 0) return 0
  const fraction = Math.min(1, Math.max(0, offset / length))
  if (length <= viewport) return fraction
  const lastScreen = Math.max(0, 1 - (1 - fraction) * length / viewport)
  const approach = lastScreen * lastScreen * (3 - 2 * lastScreen)
  return approach + (fraction - approach) * (viewport / length)
}

// Integral of 60t²(1−t)³: continuous acceleration at both ends, thrust
// peaking at 40% of the trip, then a longer, controlled arrival.
export const travelProgress = (t: number) => t ** 3 * (20 + t * (-45 + t * (36 - 10 * t)))
export const travelVelocity = (t: number) => 60 * t ** 2 * (1 - t) ** 3
