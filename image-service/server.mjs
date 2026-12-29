import http from 'node:http'
import { pipeline, env, RawImage } from '@huggingface/transformers'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import sharp from 'sharp'
const require = createRequire(import.meta.url)
const { lanUrl, devKey } = require('../miniprogram/utils/config.js')
const lanHost = new URL(lanUrl).hostname

// Models are cached on disk after the first download.
env.cacheDir = fileURLToPath(new URL('./model-cache/', import.meta.url))
env.localModelPath = fileURLToPath(new URL('./models/', import.meta.url))
env.allowRemoteModels = false
let segmenterPromise
function segmenter() {
  if (!segmenterPromise) {
    segmenterPromise = pipeline('background-removal', 'Xenova/modnet', { dtype: 'q8', local_files_only: true }).catch(err => {
      segmenterPromise = null
      throw err
    })
  }
  return segmenterPromise
}
function reply(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}
let active = false
const handleRequest = async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') return reply(res, 200, { ready: true })
  if (req.method !== 'POST' || req.url !== '/segment') return reply(res, 404, { error: 'Not found' })
  if (req.headers['x-idphoto-dev-key'] !== devKey) return reply(res, 403, { error: 'unauthorized' })
  if (active) return reply(res, 503, { error: 'Processing in progress' })
  active = true
  let stage = 'upload'
  try {
    const chunks = []
    let length = 0
    for await (const chunk of req) {
      length += chunk.length
      if (length > 15 * 1024 * 1024) { reply(res, 413, { error: 'Image too large' }); return }
      chunks.push(chunk)
    }
    const request = new Request('http://127.0.0.1/segment', { method: 'POST', headers: req.headers, body: Buffer.concat(chunks) })
    const form = await request.formData()
    const photo = form.get('photo')
    if (!photo || typeof photo.arrayBuffer !== 'function') return reply(res, 400, { error: 'Missing photo' })
    stage = 'decode'
    const input = await sharp(Buffer.from(await photo.arrayBuffer()), { limitInputPixels: 40000000 })
      .rotate().resize({ width: 1280, height: 1600, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
    stage = 'inference'
    const remove = await segmenter()
    const rawInput = await RawImage.fromBlob(new Blob([input], { type: 'image/png' }))
    const outputs = await remove(rawInput)
    const image = outputs[0]
    stage = 'encode'
    const png = await sharp(Buffer.from(image.data), { raw: { width: image.width, height: image.height, channels: image.channels } }).png().toBuffer()
    reply(res, 200, { png: png.toString('base64') })
  } catch (err) {
    console.error('Segmentation failed at', stage, err.message)
    if (!res.headersSent) reply(res, 500, { error: stage })
  } finally { active = false }
}
const server = http.createServer(handleRequest)
const lanServer = http.createServer(handleRequest)
// Load the local model before accepting requests so startup errors are visible.
await segmenter()
server.listen(8765, '127.0.0.1', () => console.log('Image service ready at http://127.0.0.1:8765'))
lanServer.on('error', err => console.error('LAN listener unavailable:', err.message))
lanServer.listen(8765, lanHost, () => console.log('LAN development listener ready at', lanHost))
