// Each chapter is one more interval along the same route. Fractional
// positions describe the same point for wheel, touch, and direct navigation.
export function voyagePosition(chapter: number) {
  return {
    x: .13 * chapter,
    y: -.04 * chapter,
    z: .957 * chapter,
  }
}

// Integral of 60t²(1−t)³: continuous acceleration at both ends, thrust
// peaking at 40% of the trip, then a longer, controlled arrival.
export const travelProgress = (t: number) => t ** 3 * (20 + t * (-45 + t * (36 - 10 * t)))
export const travelVelocity = (t: number) => 60 * t ** 2 * (1 - t) ** 3
