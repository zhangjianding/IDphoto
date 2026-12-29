import { pipeline, env, RawImage } from '@huggingface/transformers'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

env.cacheDir = fileURLToPath(new URL('./model-cache/', import.meta.url))
env.localModelPath = fileURLToPath(new URL('./models/', import.meta.url))
env.allowRemoteModels = false

const profiles = {
  fast: 'shozebDev/birefnet-lite-512-onnx',
  quality: 'onnx-community/BiRefNet-portrait-ONNX'
}
const profile = process.env.IDPHOTO_MODEL_PROFILE || 'fast'
if (!Object.hasOwn(profiles, profile)) throw new Error(`Unknown portrait profile: ${profile}`)
const requestedThreads = Number(process.env.IDPHOTO_THREADS || 8)
const threads = Number.isInteger(requestedThreads) && requestedThreads >= 1 && requestedThreads <= 16 ? requestedThreads : 8

let modelPromise
export function loadPortraitModel() {
  if (!modelPromise) {
    modelPromise = pipeline('background-removal', profiles[profile], {
      dtype: 'fp16', local_files_only: true,
      session_options: {
        intraOpNumThreads: threads, interOpNumThreads: 1,
        enableCpuMemArena: false, enableMemPattern: false, graphOptimizationLevel: 'basic', logSeverityLevel: 3
      }
    })
      .catch(err => { modelPromise = null; throw err })
  }
  return modelPromise
}

export async function cutPortrait(bytes) {
  const { data, info } = await sharp(bytes, { limitInputPixels: 40000000 })
    .rotate().resize({ width: 1280, height: 1600, fit: 'inside', withoutEnlargement: true })
    .removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })
  const image = new RawImage(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), info.width, info.height, info.channels)
  const remove = await loadPortraitModel()
  const [result] = await remove(image)
  return sharp(Buffer.from(result.data), { raw: { width: result.width, height: result.height, channels: result.channels } }).png().toBuffer()
}
