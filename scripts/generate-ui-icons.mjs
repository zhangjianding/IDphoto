import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
const require = createRequire(new URL('../image-service/package.json', import.meta.url))
const sharp = require('sharp')
const icons = {
  suit: ['#bd7737', '<path d="m18 9 6 5 6-5 11 6 4 25-11 3-2-16v17H16V27l-2 16-11-3 4-25z" fill="#efb56d"/><path d="m18 9 6 17 6-17M24 26v18M12 18l4 9m20-9-4 9" fill="none"/>'],
  compress: ['#6555ee', '<path d="M24 5v11m-6-5 6 5 6-5M24 43V32m-6 5 6-5 6 5M8 24h32M13 19l-5 5 5 5m22-10 5 5-5 5"/>'],
  resize: ['#777b9a', '<path d="M7 40 40 7v33zM19 35h16V19z"/><path d="m12 35 4 4m2-10 4 4m2-10 4 4"/>'],
  print: ['#6555ee', '<rect x="8" y="12" width="30" height="23" rx="4"/><path d="M15 29h16M15 19h9m-2 20h19V19"/>'],
  settings: ['#626c83', '<path d="m20 6 8 0 2 6 6 3 6-1 4 7-4 5-1 6 3 5-6 6-6-3-6 1-5 4-7-4 1-7-3-6-5-3 2-8 7-1 4-4z"/><circle cx="25" cy="25" r="7"/>'],
  photos: ['#6754ed', '<rect x="7" y="7" width="34" height="34" rx="5"/><circle cx="32" cy="17" r="3"/><path d="m10 35 10-12 7 8 5-5 7 9"/>'],
  records: ['#68718b', '<circle cx="24" cy="24" r="17"/><path d="M24 13v12l8 5"/>'],
  orders: ['#a16c38', '<path d="M11 6h26v36l-5-3-4 3-4-3-4 3-4-3-5 3zM17 15h14m-14 7h14m-14 7h9"/>'],
  faq: ['#ed526c', '<path d="M15 16a9 9 0 1 1 15 7c-5 3-6 5-6 9"/><circle cx="24" cy="39" r="1.5"/>'],
  contact: ['#776cc8', '<path d="M8 20c0-7 7-12 16-12s16 5 16 12-7 12-16 12h-4l-8 6 2-9c-4-2-6-5-6-9z"/><path d="M17 20h1m6 0h1m6 0h1"/>'],
  privacy: ['#737c91', '<path d="M12 5h17l8 8v30H12zM29 5v9h8M18 22h13m-13 7h13m-13 7h9"/>'],
  avatar: ['#5548a5', '<circle cx="24" cy="16" r="9" fill="#5548a5" stroke="none"/><path d="M8 41c1-10 7-16 16-16s15 6 16 16z" fill="#5548a5" stroke="none"/>']
}
const dir = new URL('../miniprogram/assets/', import.meta.url)
await mkdir(dir, { recursive: true })
for (const [name, [color, shape]] of Object.entries(icons)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 48 48"><g stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${shape}</g></svg>`
  await writeFile(new URL(`${name}.png`, dir), await sharp(Buffer.from(svg)).png().toBuffer())
}
