import sharp from 'sharp'

// Center the limb vertically so the CSS horizon scales from its crest.
const width = 2880, height = 840
const data = Buffer.alloc(width * height * 4)
const smooth = t => t * t * (3 - 2 * t)
const mix = (a, b, t) => a + (b - a) * t
const byte = x => Math.max(0, Math.min(255, Math.round(x)))
function hash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i)
  return mix(mix(hash(i,j), hash(i+1,j), u), mix(hash(i,j+1), hash(i+1,j+1), u), smooth(y-j))
}
function clouds(x, y) {
  let sum = 0, amp = .54
  for (let k = 0; k < 8; k++) {
    sum += amp * noise(x, y)
    amp *= .57
    const next = 1.7 * x + 1.2 * y
    y = 1.7 * y - 1.2 * x
    x = next
  }
  return sum
}

for (let j = 0; j < height; j++) {
  for (let i = 0; i < width; i++) {
    const x = 2 * i / width - 1
    const d = j - height / 2 - 215 * x * x
    const pos = (j * width + i) * 4
    const grain = hash(i, j) - .5
    const light = .36 + .64 * Math.exp(-3 * x * x)
    const violet = smooth((x + 1) / 2)
    const tint = [84 + 99 * violet, 156 - 64 * violet, 255]
    const rim = Math.exp(-Math.abs(d) / 3.8)
    const air = Math.exp(-Math.abs(d) / 27)
    if (d < 0) {
      const haze = Math.exp(d / 118) * (1 + d / 420)
      const alpha = light * (.65 * haze + .48 * air + rim)
      for (let c = 0; c < 3; c++) data[pos+c] = byte(tint[c] * (.72 + air * .37) + 180 * rim + grain * 7)
      data[pos+3] = byte(alpha * 255)
    } else {
      // Foreshorten the distant clouds and warp the bands into eddies.
      const u = x * 7, v = Math.sqrt(d) * .44
      const warp = clouds(u, v)
      const density = clouds(u * 3 + warp * 4, v * 3 - warp * 3)
      const surface = Math.max(0, density - .44) ** 1.65 * 3.8 + .026
      const reflected = Math.exp(-d / 90) * surface
      const shine = light * (.41 * air + reflected + rim)
      for (let c = 0; c < 3; c++) data[pos+c] = byte([5,8,20][c] + tint[c] * shine + 133 * rim + grain * (3 + 15 * reflected))
      data[pos+3] = 255
    }
  }
}
// Both sizes use the same cloud field and rim so the projection survives rotation.
for (const [suffix, targetWidth] of [['', width], ['-small', 1600]]) {
  const { size } = await sharp(data, { raw: { width, height, channels: 4 } })
    .resize(targetWidth)
    .webp({ quality: 87, alphaQuality: 82, effort: 6, smartSubsample: true })
    .toFile(`src/features/cosmic/horizon${suffix}.webp`)
  console.log(`Horizon ${targetWidth}px: ${size} bytes`)
}
