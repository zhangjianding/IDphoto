import { readFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'

const photo = process.argv[2]
if (!photo) {
  console.error('Usage: node scripts/benchmark-portrait.mjs <photo-path>')
  process.exit(1)
}

const { cutPortrait, loadPortraitModel } = await import('../image-service/portrait-matting.mjs')
const bytes = await readFile(photo)
let start = performance.now()
await loadPortraitModel()
console.log(`Model load: ${((performance.now() - start) / 1000).toFixed(2)} s`)
for (let i = 0; i < 3; i++) {
  start = performance.now()
  const png = await cutPortrait(bytes)
  console.log(`Run ${i + 1}: ${((performance.now() - start) / 1000).toFixed(2)} s, ${png.length} bytes`)
}
