import sharp from 'sharp'
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises'

await import('./build-horizon.mjs')
await import('./build-cosmos.mjs')

await mkdir('src/assets/fonts', { recursive: true })
await mkdir('public/branding', { recursive: true })
const branding = 'assets/source/branding'
await sharp(`${branding}/logo-mark.png`).webp({ lossless: true, effort: 6 }).toFile('src/assets/logo-mark.webp')
await sharp(`${branding}/social-preview.png`).png({ palette: true, effort: 10, dither: 0 })
  .toFile('public/branding/social-preview.png')

// Keep the original 16, 32, 48 and 64px icon artwork, rebuilding the ICO
// directory with offsets relative to the smaller header.
const icon = await readFile(`${branding}/favicon.ico`)
const header = icon.subarray(0, 6)
const entries = [], images = []
for (let i = 0; i < header.readUInt16LE(4); i++) {
  const entry = icon.subarray(6 + i * 16, 22 + i * 16)
  if (!entry[0] || entry[0] > 64) continue
  const offset = entry.readUInt32LE(12)
  images.push(icon.subarray(offset, offset + entry.readUInt32LE(8)))
  entries.push(entry)
}
header.writeUInt16LE(entries.length, 4)
let offset = 6 + entries.length * 16
for (const entry of entries) {
  entry.writeUInt32LE(offset, 12)
  offset += entry.readUInt32LE(8)
}
await writeFile('public/favicon.ico', Buffer.concat([header, ...entries, ...images]))

// A portrait derivative preserves the original composition for the larger ID.
await sharp('assets/source/avatar.png').resize({ width: 720, withoutEnlargement: true }).webp({ quality: 85, effort: 6 }).toFile('src/assets/avatar-portrait.webp')
const fontFiles = [
  ['@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2', 'manrope-latin.woff2'],
  ['@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2', 'ibm-plex-mono-latin.woff2'],
]
await mkdir('public/fonts', { recursive: true })
for (const [sourceFile, target] of fontFiles) await copyFile(`node_modules/${sourceFile}`, `src/assets/fonts/${target}`)
for (const pkg of ['@fontsource-variable/manrope', '@fontsource/ibm-plex-mono']) {
  const license = await readFile(`node_modules/${pkg}/LICENSE`, 'utf8')
  await writeFile(`public/fonts/${pkg.includes('manrope') ? 'MANROPE' : 'IBM-PLEX-MONO'}-LICENSE.txt`, license)
}
console.log('Local fonts, optimized avatar, and cosmic assets prepared.')
