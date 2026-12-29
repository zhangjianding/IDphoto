import { pipeline, env, RawImage } from '@huggingface/transformers'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

env.cacheDir = fileURLToPath(new URL('./model-cache/', import.meta.url))
env.localModelPath = fileURLToPath(new URL('./models/', import.meta.url))
env.allowRemoteModels = false

let modelPromise
export function loadPortraitModel() {
  if (!modelPromise) {
    modelPromise = pipeline('background-removal', 'onnx-community/BiRefNet-portrait-ONNX', {
      dtype: 'fp16', local_files_only: true,
      session_options: {
        intraOpNumThreads: 4, interOpNumThreads: 1,
        enableCpuMemArena: false, enableMemPattern: false, graphOptimizationLevel: 'basic'
      }
    })
      .catch(err => { modelPromise = null; throw err })
  }
  return modelPromise
}

export async function cutPortrait(bytes) {
  const input = await sharp(bytes, { limitInputPixels: 40000000 })
    .rotate().resize({ width: 1280, height: 1600, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
  const image = await RawImage.fromBlob(new Blob([input], { type: 'image/png' }))
  const remove = await loadPortraitModel()
  const [result] = await remove(image)
  return sharp(Buffer.from(result.data), { raw: { width: result.width, height: result.height, channels: result.channels } }).png().toBuffer()
}
