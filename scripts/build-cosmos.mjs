import sharp from 'sharp'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

// Continuous non-tiled value noise: every octave samples the same immutable world.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const smooth = x => x * x * (3 - 2 * x)
function hash(x, y, seed) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed
  n = Math.imul(n ^ n >>> 13, 1274126177)
  return ((n ^ n >>> 16) >>> 0) / 4294967295
}
function noise(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y), u = smooth(x - ix), v = smooth(y - iy)
  const a = hash(ix, iy, seed), b = hash(ix + 1, iy, seed), c = hash(ix, iy + 1, seed), d = hash(ix + 1, iy + 1, seed)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
function fbm(x, y, seed, octaves = 5) {
  let sum = 0, weight = .54
  for (let i = 0; i < octaves; i++) {
    sum += weight * noise(x, y, seed + i * 751)
    x = x * 2.07 + 17.8; y = y * 2.03 - 9.1; weight *= .48
  }
  return sum
}
const width = 1600, height = 1100
await mkdir(new URL('../src/features/cosmic/textures/', import.meta.url), { recursive: true })
for (const layer of ['galactic', 'filaments', 'veil']) {
  const pixels = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = x / width, v = y / height, i = (y * width + x) * 4
    const edge = smooth(clamp(Math.min(u, 1 - u, v, 1 - v) * 12))
    const warp = fbm(u * 5, v * 5, 931, 4)
    const w = fbm(u * 8 + warp * 3, v * 7 - warp * 2, 1749)
    let r, g, b, a
    if (layer === 'galactic') {
      // An oblique, torn stellar arm crosses the upper right, leaving the text's
      // left-center region mostly empty. No decorative central spiral.
      const path = .64 - .34 * u + (warp - .5) * .13
      const band = Math.exp(-(((v - path) / (.038 + w * .09)) ** 2))
      const dust = smooth(clamp((fbm(u * 19 + w, v * 23, 44) - .38) * 4))
      const density = band * (.16 + w * .84) * (1 - dust * .78)
      const stars = hash(x, y, 1891) > 1 - density * .035 ? 9 + hash(x, y, 274) * 38 : 0
      r = 4 + density * 18 + stars; g = 7 + density * 23 + stars; b = 15 + density * 38 + stars
      a = edge * 255
    } else {
      const seed = layer === 'filaments' ? 2201 : 9703
      const bend = fbm(u * 4 + 8, v * 4 - 3, seed, 4)
      const xx = u * 8 + bend * 3, yy = v * 8 + warp * 2
      const cloud = fbm(xx, yy, seed)
      const ridge = 1 - Math.abs(noise(xx * 2.3 + cloud * 4, yy * 2.6 - cloud * 3, seed + 99) * 2 - 1)
      const thread = Math.pow(ridge, 6) * .32
      const axis = layer === 'filaments' ? .83 - .50 * u + (bend - .5) * .27 : .25 + .52 * u + (bend - .5) * .21
      const envelope = Math.exp(-(((v - axis) / (layer === 'filaments' ? .12 : .075)) ** 2))
      const pockets = smooth(clamp((cloud - .27) * 2.8))
      const emission = envelope * pockets * (.24 + cloud * .6 + thread)
      const lane = smooth(clamp((fbm(xx * 1.7 + 31, yy * 2.2, seed + 31, 4) - .43) * 7))
      const cool = noise(u * 6, v * 5, seed + 2)
      r = 17 + cool * 25 + emission * 12
      g = 27 + (1 - cool) * 25 + emission * 13
      b = 56 + cool * 20 + emission * 32
      const dark = lane * envelope * .46
      const lum = emission * (layer === 'filaments' ? .68 : .42)
      const total = lum + dark
      if (total) {
        r = (r * lum + 3 * dark) / total; g = (g * lum + 6 * dark) / total; b = (b * lum + 14 * dark) / total
      }
      // Keep structure in the warped ridges rather than random alpha noise.
      a = edge * clamp(total) * 255
    }
    pixels[i] = Math.round(r); pixels[i + 1] = Math.round(g); pixels[i + 2] = Math.round(b); pixels[i + 3] = Math.round(a)
  }
  const source = sharp(pixels, { raw: { width, height, channels: 4 } })
  // WebP retains the pinprick stars. AVIF preserves the fine translucent
  // gradients in the dust layers without reducing alpha to a few levels.
  const format = layer === 'galactic' ? 'webp' : 'avif'
  const encode = image => format === 'webp'
    ? image.webp({ quality: 90, alphaQuality: 95, effort: 6 }).toBuffer()
    : image.avif({ quality: 70, effort: 5, chromaSubsampling: '4:4:4' }).toBuffer()
  const bytes = await encode(source.clone())
  const small = await encode(source.resize(960, 660))
  for (const [suffix, data] of [['', bytes], ['-small', small]]) {
    const path = new URL(`../src/features/cosmic/textures/${layer}${suffix}.${format}`, import.meta.url)
    if (process.argv.includes('--check')) {
      if (!data.equals(await readFile(path))) throw new Error(`${layer}${suffix} is stale; run pnpm assets:cosmos`)
    } else await writeFile(path, data)
  }
  console.log(`${layer}: ${bytes.length} bytes desktop / ${small.length} bytes compact`)
}
