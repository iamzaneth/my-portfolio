import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cosmicPlanes, planetRoute, projectCosmicPlane } from '../src/features/cosmic/cosmicProjection.ts'
import { voyagePosition } from '../src/features/chapters/flightPath.ts'
function view(position, width = 1440, height = 900, attenuation = 1) {
  const p = voyagePosition(position)
  return { x: p.x * attenuation, y: p.y * attenuation, z: p.z * attenuation, width, height, centerX: width * .52, centerY: height * .47 }
}
test('cloud boundaries stay well outside all seven viewports along the whole route', () => {
  for (const [width, height] of [[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[360,800]]) {
    for (const attenuation of [1, .62, .18]) for (let chapter = 0; chapter <= 4; chapter += .1) {
      for (const plane of cosmicPlanes) {
        const p = projectCosmicPlane(plane, view(chapter, width, height, attenuation))
        assert.ok(p.x < -width * .2 && p.y < -height * .2)
        assert.ok(p.x + p.width > width * 1.2 && p.y + p.height > height * 1.2)
      }
    }
  }
})
test('forward and reverse travel exactly retrace immutable cosmic planes', () => {
  for (const plane of cosmicPlanes) for (let i = 0; i <= 40; i++) {
    const a = projectCosmicPlane(plane, view(i / 10)), b = projectCosmicPlane(plane, view(4 - (40 - i) / 10))
    for (const key of Object.keys(a)) assert.ok(Math.abs(a[key] - b[key]) < 1e-9)
  }
})
test('near structures expand more than the distant galactic structure', () => {
  const ratio = plane => projectCosmicPlane(plane, view(4)).width / projectCosmicPlane(plane, view(0)).width
  assert.ok(ratio(cosmicPlanes[2]) > ratio(cosmicPlanes[1]))
  assert.ok(ratio(cosmicPlanes[1]) > ratio(cosmicPlanes[0]))
  assert.ok(ratio(cosmicPlanes[0]) < 1.12)
})

test('planetary scenery fades across chapter boundaries and retraces on return', () => {
  let previous = planetRoute(0, 0)
  assert.equal(previous.ascent, 0)
  assert.equal(previous.daylight, 1)
  for (let i = 1; i <= 400; i++) {
    const next = planetRoute(i / 100, 0)
    const reverse = planetRoute(4 - (400 - i) / 100, 0)
    for (const [key, value] of Object.entries(next)) {
      assert.ok(value >= 0 && value <= 1, key)
      assert.ok(Math.abs(value - previous[key]) < .04, key)
      assert.ok(Math.abs(value - reverse[key]) < 1e-9, key)
    }
    assert.ok(next.ascent >= previous.ascent && next.daylight <= previous.daylight)
    previous = next
  }
  assert.ok(planetRoute(1, 0).daylight > 0)
  assert.equal(planetRoute(2, 0).daylight, 0)
  assert.equal(planetRoute(2, 0).crescent, 1)
  assert.equal(previous.crescent, 0)
  assert.equal(previous.arrival, 1)
})

test('native scrolling starts liftoff early without shifting planets on long reading pages', () => {
  const early = planetRoute(0, .3)
  assert.ok(early.ascent > 0 && early.daylight < 1)
  for (const chapter of [1, 2, 3, 4]) {
    assert.deepEqual(planetRoute(chapter, .55), planetRoute(chapter, 0))
  }
})
