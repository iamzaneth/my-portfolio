// Each chapter is one more interval along the same route. Fractional
// positions describe the same point for wheel, touch, and direct navigation.
export function voyagePosition(chapter: number) {
  return {
    x: .13 * chapter,
    y: -.04 * chapter,
    z: .66 * chapter,
  }
}
