import sharp from 'sharp'
import { faceLandmarks, FaceDetectionError } from './face-landmarks.mjs'
import { restorePhoto } from './photo-restoration.mjs'
import { restoreFace } from './gfpgan-restore.mjs'

const oval = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
const features = [
  [33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7],
  [263,466,388,387,386,385,384,398,362,382,381,380,374,373,390,249],
  [70,63,105,66,107,55,65,52,53,46], [336,296,334,293,300,276,283,282,295,285],
  [61,146,91,181,84,17,314,405,321,375,291,308,324,318,402,317,14,87,178,88,95,78,191,80,81,82,13,312,311,310,415,308]
]
const clamp = x => Math.max(0, Math.min(1, x))
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x) }

function polygonDistance(x, y, polygon) {
  let inside = false, distance = Infinity
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j], b = polygon[i], dx = b.x - a.x, dy = b.y - a.y
    if ((a.y > y) !== (b.y > y) && x < dx * (y - a.y) / dy + a.x) inside = !inside
    const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))
    distance = Math.min(distance, Math.hypot(x - a.x - t * dx, y - a.y - t * dy))
  }
  return inside ? distance : -distance
}

function underEye(points, outer, inner, lower) {
  const a = points[outer], b = points[inner], lid = points[lower]
  const width = Math.hypot(b.x - a.x, b.y - a.y)
  const angle = Math.atan2(b.y - a.y, b.x - a.x)
  return { x: (a.x + b.x) / 2, y: lid.y + width * 0.19, width: width * 0.59,
    height: width * 0.27, cos: Math.cos(angle), sin: Math.sin(angle) }
}

function eyeWeight(x, y, eye) {
  const dx = x - eye.x, dy = y - eye.y
  const u = (dx * eye.cos + dy * eye.sin) / eye.width
  const v = (-dx * eye.sin + dy * eye.cos) / eye.height
  return smooth(1 - u * u - v * v)
}

export async function skinPreview(bytes) {
  const restored = await restorePhoto(bytes)
  const { data, info } = await sharp(restored, { limitInputPixels: 40000000 })
    .resize({ width: 1280, height: 1600, fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const points = await faceLandmarks(data, width, height)
  const face = oval.map(i => points[i]), holes = features.map(ids => ids.map(i => points[i]))
  const faceWidth = Math.max(...face.map(p => p.x)) - Math.min(...face.map(p => p.x))
  if (faceWidth < 35) throw new FaceDetectionError('人脸太小，请选择更清晰的照片')
  const eyes = [underEye(points, 33, 133, 145), underEye(points, 263, 362, 374)]
  const radius = Math.max(1, Math.min(8, faceWidth / 110))
  const raw = { width, height, channels: 4 }
  const [detail, tone] = await Promise.all([1, 3].map(scale => sharp(data, { raw }).removeAlpha().blur(radius * scale).raw().toBuffer()))
  const x0 = Math.max(0, Math.floor(Math.min(...face.map(p => p.x))))
  const x1 = Math.min(width, Math.ceil(Math.max(...face.map(p => p.x))))
  const y0 = Math.max(0, Math.floor(Math.min(...face.map(p => p.y))))
  const y1 = Math.min(height, Math.ceil(Math.max(...face.map(p => p.y))))
  const feather = Math.max(2, faceWidth * 0.035)
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * width + x) * 4, j = (y * width + x) * 3
    if (data[i + 3] < 128) continue
    let mask = smooth(polygonDistance(x, y, face) / feather)
    if (!mask) continue
    for (const hole of holes) {
      const d = polygonDistance(x, y, hole)
      mask *= smooth(-d / feather)
      if (!mask) break
    }
    if (!mask) continue
    const r = data[i], g = data[i + 1], b = data[i + 2]
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
    const skin = clamp(Math.min((cr - 125) / 12, (185 - cr) / 12, (cb - 70) / 12, (140 - cb) / 12))
    mask *= skin
    if (!mask) continue
    const lum = 0.299 * r + 0.587 * g + 0.114 * b
    const local = 0.299 * tone[j] + 0.587 * tone[j + 1] + 0.114 * tone[j + 2]
    // Lift isolated darker spots toward their local tone while keeping surrounding texture.
    const redness = (r - (g + b) / 2) - (tone[j] - (tone[j + 1] + tone[j + 2]) / 2)
    const spot = Math.max(smooth((local - lum - 3) / 14), smooth((redness - 3) / 14)) * 0.65
    const under = Math.max(...eyes.map(eye => eyeWeight(x, y, eye)))
    for (let c = 0; c < 3; c++) {
      const softened = data[i + c] * (1 - spot) + detail[j + c] * spot
      const lift = 3 + 7 * under + (c === 0 ? 0.7 * under : 0)
      data[i + c] = Math.max(0, Math.min(255, Math.round(data[i + c] * (1 - mask) + (softened + lift) * mask)))
    }
  }
  const mark = Buffer.from(`<svg width="${width}" height="${height}"><text x="50%" y="55%" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="${Math.max(18, Math.round(width / 10))}" fill="white" stroke="#333" stroke-width="1" opacity="0.55" transform="rotate(-25 ${width / 2} ${height / 2})">PREVIEW</text></svg>`)
  const prepared = await sharp(data, { raw }).png().toBuffer()
  const restoredFace = await restoreFace(prepared, points)
  return sharp(restoredFace).composite([{ input: mark }]).png().toBuffer()
}
