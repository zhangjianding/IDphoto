import sharp from 'sharp'

const clamp = (n, low, high) => Math.max(low, Math.min(high, n))
const byte = n => clamp(Math.round(n), 0, 255)
const luminance = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b

// Conservative restoration of existing pixels. No synthesized facial features.
export async function restorePhoto(bytes) {
  const source = sharp(bytes, { limitInputPixels: 40000000 })
  const metadata = await source.metadata()
  const scale = Math.min(1280 / metadata.width, 1600 / metadata.height,
    Math.max(metadata.width, metadata.height) < 900 ? 1.5 : 1)
  const { data, info } = await source
    .resize({ width: Math.max(1, Math.round(metadata.width * scale)), height: Math.max(1, Math.round(metadata.height * scale)), fit: 'inside', kernel: 'lanczos3' })
    .toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const rgb = await sharp(data, { raw: { width, height, channels: 4 } }).removeAlpha().raw().toBuffer()
  const [median, soft] = await Promise.all([
    sharp(rgb, { raw: { width, height, channels: 3 } }).median(3).raw().toBuffer(),
    sharp(rgb, { raw: { width, height, channels: 3 } }).blur(0.9).raw().toBuffer()
  ])
  // Estimate a small color-cast correction from near-neutral, opaque pixels.
  const sums = [0, 0, 0]; let samples = 0
  for (let p = 0; p < width * height; p += 4) {
    if (data[p * 4 + 3] < 250) continue
    const r = rgb[p * 3], g = rgb[p * 3 + 1], b = rgb[p * 3 + 2]
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    if (min < 50 || max > 235 || max - min > 22) continue
    sums[0] += r; sums[1] += g; sums[2] += b; samples++
  }
  const average = (sums[0] + sums[1] + sums[2]) / 3
  const gains = sums.map(sum => samples >= 100 ? clamp(1 + 0.5 * (average / Math.max(1, sum) - 1), 0.96, 1.04) : 1)
  const cleaned = Buffer.from(rgb)
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const p = y * width + x, j = p * 3
    if (data[p * 4 + 3] < 250) continue
    const difference = Math.abs(luminance(rgb[j], rgb[j + 1], rgb[j + 2]) - luminance(median[j], median[j + 1], median[j + 2]))
    // Suppress small isolated noise while retaining high-contrast edges.
    const noise = difference < 18 ? 0.48 * (1 - difference / 18) : 0
    for (let c = 0; c < 3; c++) {
      let value = rgb[j + c] * (1 - noise) + median[j + c] * noise
      // Reduce small discontinuities at common JPEG block boundaries.
      if (x % 8 === 0 || y % 8 === 0) {
        const step = x % 8 === 0 ? 3 : width * 3
        const neighbor = (rgb[j + c - step] + rgb[j + c + step]) / 2
        if (Math.abs(value - neighbor) < 12) value = value * 0.8 + neighbor * 0.2
      }
      cleaned[j + c] = byte(value)
    }
  }
  for (let p = 0; p < width * height; p++) {
    if (data[p * 4 + 3] < 250) continue
    const j = p * 3, i = p * 4
    const lum = luminance(cleaned[j], cleaned[j + 1], cleaned[j + 2])
    const lift = 8 * Math.max(0, 1 - lum / 180) ** 1.5
    for (let c = 0; c < 3; c++) {
      const detail = clamp(cleaned[j + c] - soft[j + c], -18, 18)
      data[i + c] = byte(cleaned[j + c] * gains[c] + lift + 0.5 * detail)
    }
  }
  return sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer()
}
