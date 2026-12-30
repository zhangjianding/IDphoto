import http from 'node:http'
import { cutPortrait, loadPortraitModel } from './portrait-matting.mjs'
import { skinPreview } from './skin-enhancement.mjs'
import { FaceDetectionError } from './face-landmarks.mjs'
import { GfpganError } from './gfpgan-restore.mjs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { segmentationUrl, lanUrl, devKey } = require('../miniprogram/utils/config.js')
const localAddress = new URL(segmentationUrl)
const lanAddress = new URL(lanUrl)

function reply(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}
let active = false
const handleRequest = async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') return reply(res, 200, { ready: true })
  if (req.method !== 'POST' || !['/segment', '/skin-preview'].includes(req.url)) return reply(res, 404, { error: 'Not found' })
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
    stage = 'inference'
    const bytes = Buffer.from(await photo.arrayBuffer())
    const png = await (req.url === '/skin-preview' ? skinPreview(bytes) : cutPortrait(bytes))
    reply(res, 200, { png: png.toString('base64') })
  } catch (err) {
    if (err instanceof FaceDetectionError) return reply(res, 422, { error: 'face', message: err.message })
    if (err instanceof GfpganError) return reply(res, 503, { error: 'gfpgan', message: err.message })
    console.error('Segmentation failed at', stage, err.message)
    if (!res.headersSent) reply(res, 500, { error: stage })
  } finally { active = false }
}
const server = http.createServer(handleRequest)
const lanServer = http.createServer(handleRequest)
// Load the local model before accepting requests so startup errors are visible.
await loadPortraitModel()
server.listen(Number(localAddress.port || 8765), '127.0.0.1', () => console.log('Image service ready at', localAddress.origin))
lanServer.on('error', err => console.error('LAN listener unavailable:', err.message))
lanServer.listen(Number(lanAddress.port || 8765), lanAddress.hostname, () => console.log('LAN development listener ready at', lanAddress.origin))
