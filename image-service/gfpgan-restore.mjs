export class GfpganError extends Error {}

export async function restoreFace(png, landmarks) {
  const midpoint = (a, b) => [(landmarks[a].x + landmarks[b].x) / 2, (landmarks[a].y + landmarks[b].y) / 2]
  const point = i => [landmarks[i].x, landmarks[i].y]
  const points = [midpoint(33, 133), midpoint(263, 362), point(1), point(61), point(291)]
  const url = process.env.IDPHOTO_GFPGAN_URL || 'http://127.0.0.1:8770/restore'
  let response
  try {
    response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ png: png.toString('base64'), points }), signal: AbortSignal.timeout(600000) })
  } catch (_) { throw new GfpganError('GFPGAN 服务未启动或处理超时，请检查图像服务。') }
  if (!response.ok) throw new GfpganError('GFPGAN 人脸修复失败，请重试。')
  const result = await response.json()
  if (!result.png) throw new GfpganError('GFPGAN 返回结果无效。')
  return Buffer.from(result.png, 'base64')
}
