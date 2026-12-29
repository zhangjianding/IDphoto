import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
const require = createRequire(new URL('../image-service/package.json', import.meta.url))
const sharp = require('sharp')
const icons = {
  home: '<path d="M12 37 40 13l28 24v31H49V49H31v19H12z"/>',
  tools: '<rect x="13" y="13" width="23" height="23" rx="5"/><rect x="44" y="13" width="23" height="23" rx="5"/><rect x="13" y="44" width="23" height="23" rx="5"/><rect x="44" y="44" width="23" height="23" rx="5"/>',
  mine: '<circle cx="40" cy="26" r="13"/><path d="M14 68c1-15 11-24 26-24s25 9 26 24"/>'
}
const dir = new URL('../miniprogram/assets/', import.meta.url)
await mkdir(dir, { recursive: true })
for (const [name, paths] of Object.entries(icons)) {
  for (const [suffix, color] of [['', '#757b90'], ['-on', '#6359dc']]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="81" height="81" viewBox="0 0 80 80"><g fill="none" stroke="${color}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${paths}</g></svg>`
    await writeFile(new URL(`${name}${suffix}.png`, dir), await sharp(Buffer.from(svg)).png().toBuffer())
  }
}
