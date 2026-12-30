import { readFile } from 'node:fs/promises'
import * as ort from 'onnxruntime-node'

let sessions
export class FaceDetectionError extends Error {}
async function models() {
  if (!sessions) sessions = (async () => {
    const pack = await readFile(new URL('./models/face/mediapipe-face.pack', import.meta.url))
    if (pack.toString('ascii', 0, 4) !== 'NCMP' || pack.readUInt32LE(4) !== 1) throw new Error('人脸模型文件无效')
    const files = {}; let offset = 12
    for (let i = 0; i < pack.readUInt32LE(8); i++) {
      const length = pack.readUInt32LE(offset); offset += 4
      const name = pack.toString('utf8', offset, offset + length); offset += length
      const size = pack.readUInt32LE(offset); offset += 4
      files[name] = pack.subarray(offset, offset + size); offset += size
    }
    const options = { intraOpNumThreads: 2, interOpNumThreads: 1, logSeverityLevel: 3 }
    return Promise.all(['detector', 'mesh'].map(name => ort.InferenceSession.create(files[name], options)))
  })().catch(error => { sessions = null; throw error })
  return sessions
}

// Sample a square crop into an NHWC RGB tensor. Coordinates refer to the source image.
function crop(data, width, height, left, top, side, size, normalize) {
  const out = new Float32Array(size * size * 3)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sx = left + (x + 0.5) * side / size - 0.5, sy = top + (y + 0.5) * side / size - 0.5
    const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0
    for (let c = 0; c < 3; c++) {
      let value = 0
      for (let dy = 0; dy <= 1; dy++) for (let dx = 0; dx <= 1; dx++) {
        const px = x0 + dx, py = y0 + dy
        if (px >= 0 && py >= 0 && px < width && py < height) value += data[(py * width + px) * 4 + c] * (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy)
      }
      out[(y * size + x) * 3 + c] = normalize ? value / 127.5 - 1 : value / 255
    }
  }
  return new ort.Tensor('float32', out, [1, size, size, 3])
}

function overlap(a, b) {
  const intersection = Math.max(0, Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2)) *
    Math.max(0, Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2))
  return intersection / (a.w * a.h + b.w * b.h - intersection)
}

export async function faceLandmarks(data, width, height) {
  const [detector, mesh] = await models()
  const side = Math.max(width, height), left = (width - side) / 2, top = (height - side) / 2
  const detected = await detector.run({ [detector.inputNames[0]]: crop(data, width, height, left, top, side, 128, true) })
  const boxes = detected.regressors.data, scores = detected.classificators.data, candidates = []
  let anchor = 0
  for (const [grid, repeats] of [[16, 2], [8, 6]]) for (let y = 0; y < grid; y++) for (let x = 0; x < grid; x++) for (let r = 0; r < repeats; r++, anchor++) {
    const score = 1 / (1 + Math.exp(-scores[anchor]))
    if (score < 0.65) continue
    const i = anchor * 16
    const box = { x: left + ((x + 0.5) / grid + boxes[i] / 128) * side,
      y: top + ((y + 0.5) / grid + boxes[i + 1] / 128) * side,
      w: boxes[i + 2] / 128 * side, h: boxes[i + 3] / 128 * side, score }
    if (box.w > 10 && box.h > 10) candidates.push(box)
  }
  candidates.sort((a, b) => b.score - a.score)
  if (!candidates.length) throw new FaceDetectionError('未检测到清晰人脸，请选择正面照片')
  const face = candidates[0]
  if (candidates.some(b => b.score > 0.75 && overlap(face, b) < 0.25)) throw new FaceDetectionError('检测到多张人脸，请使用单人照片')
  const size = Math.max(face.w, face.h) * 1.5, x = face.x - size / 2, y = face.y - size / 2
  const result = await mesh.run({ [mesh.inputNames[0]]: crop(data, width, height, x, y, size, 256, false) })
  const points = result.Identity.data, presence = 1 / (1 + Math.exp(-result.Identity_1.data[0]))
  if (presence < 0.5 || points.length !== 1434) throw new FaceDetectionError('人脸关键点定位失败，请选择清晰正面照片')
  return Array.from({ length: 478 }, (_, i) => ({ x: x + points[i * 3] / 256 * size, y: y + points[i * 3 + 1] / 256 * size }))
}
