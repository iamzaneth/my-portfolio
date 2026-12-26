import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cosmicPlanes, planets, projectCosmicPlane, projectPlanet } from '../src/features/cosmic/cosmicProjection.ts'
import { flightView } from '../src/features/cosmic/flightView.ts'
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

test('planets grow with inverse depth and retrace continuously on desktop and compact routes', () => {
  for (const [width, height, compact] of [[1440,900,false], [844,390,true], [390,844,true], [1024,1024,false]]) {
    for (const planet of planets) {
      let previous
      let visible = 0
      for (let i = 0; i <= 400; i++) {
        const camera = flightView(i / 100, width, height, compact)
        const next = projectPlanet(planet, camera)
        const reverse = projectPlanet(planet, flightView(4 - (400 - i) / 100, width, height, compact))
        assert.ok(Math.abs((next?.opacity ?? 0) - (previous?.opacity ?? 0)) < .04 || i === 0)
        if (next) {
          assert.ok(next.opacity >= 0 && next.opacity <= 1)
          assert.ok(next.scale > 0 && next.scale < 4)
          if (previous) assert.ok(next.scale > previous.scale)
          for (const key of Object.keys(next)) assert.ok(Math.abs(next[key] - reverse[key]) < 1e-9)
          if (next.opacity > .1) visible++
        }
        previous = next
      }
      assert.ok(visible > 12, planet.name)
    }
  }
})

test('launch, flyby and approach travel past the viewport in the intended directions', () => {
  const at = (name, position) => projectPlanet(planets.find(p => p.name === name), flightView(position, 1440, 900, false))
  const home = at('departure-horizon', 0)
  const launch = at('departure-horizon', .3)
  assert.ok(launch.y - home.y > 80 && launch.x < home.x)
  assert.ok(launch.scale / home.scale > at('ringed-world', .3).scale / at('ringed-world', 0).scale)
  assert.equal(at('departure-horizon', 1), null)
  assert.ok(at('ringed-world', .8).x > 1400)
  assert.ok(at('passing-crescent', 1).x > 300 && at('passing-crescent', 2).x < 0)
  assert.ok(at('arrival-horizon', 4).scale > at('arrival-horizon', 3).scale * 2)
})

test('moving the camera off the route shifts the planets and rejects depths behind it', () => {
  for (const planet of planets) {
    const camera = flightView(0, 1366, 768, false)
    camera.z = planet.z - 1.2
    const a = projectPlanet(planet, camera)
    const b = projectPlanet(planet, { ...camera, x: .12, y: -.24 })
    assert.ok(Math.abs(b.x - a.x + camera.width * .05) < 1e-8)
    assert.ok(Math.abs(b.y - a.y - camera.height * .1) < 1e-8)
    assert.equal(a.scale, b.scale)
    assert.equal(projectPlanet(planet, { ...camera, z: planet.z }), null)
    assert.equal(projectPlanet(planet, { ...camera, z: planet.z + 1 }), null)
  }
})
