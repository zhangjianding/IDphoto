function isDevice() {
  return wx.getSystemInfoSync().platform !== 'devtools'
}
function serverInfo() {
  let config
  try {
    config = require('./config')
  } catch (_) {
    throw new Error('请先运行 start-image-service.ps1 生成本地配置。')
  }
  const { activeServer = 'local' } = config
  if (activeServer === 'local') return { name: '本机', url: isDevice() ? config.lanUrl : config.segmentationUrl, devKey: config.devKey }
  if (!['tencent', 'tianhuo'].includes(activeServer)) throw new Error('请检查 config.js 中的 activeServer。')
  if (isDevice()) throw new Error('云端隧道仅供 Windows 开发者工具使用。真机调试请切换到 local。')
  const sky = activeServer === 'tianhuo'
  const devKey = sky ? config.tianhuoKey : config.tencentKey || config.devKey
  if (!devKey) throw new Error('请先配置云端开发密钥。')
  return { name: sky ? '天火云' : '腾讯云', remote: true, devKey,
    url: 'http://127.0.0.1:' + (sky ? 8768 : 8767) + '/segment' }
}
async function segment(path, skin = false) {
  const { url, devKey, remote, name } = serverInfo()
  if (remote && skin) throw new Error('当前云端仅支持抠图。')
  const device = isDevice()
  return new Promise((resolve, reject) => {
    wx.uploadFile({ url: skin ? url.replace(/\/segment$/, '/skin-preview') : url, filePath: path, name: 'photo', timeout: skin ? 600000 : 180000,
      header: { 'X-IDPhoto-Dev-Key': devKey },
      success(res) {
        let data
        try { data = JSON.parse(res.data) } catch (_) { reject(new Error('服务返回内容无效，请检查本地图像服务。')); return }
        if (res.statusCode !== 200 || !data.png) {
          if (['face', 'gfpgan'].includes(data.error) && data.message) { reject(new Error(data.message)); return }
          const messages = { unauthorized: '本地服务配置不一致，请重启图像服务。', decode: '无法读取这张照片，请换一张 JPG 或 PNG。', inference: '人像模型处理失败，请换一张照片重试。', encode: '透明照片生成失败，请重试。' }
          reject(new Error(messages[data.error] || `图像服务返回错误 ${res.statusCode}，请稍后重试。`)); return
        }
        try {
          const target = `${wx.env.USER_DATA_PATH}/${skin ? 'skin' : 'cutout'}-${Date.now()}.png`
          const buffer = wx.base64ToArrayBuffer(data.png)
          wx.getFileSystemManager().writeFile({ filePath: target, data: buffer, success: () => resolve(target),
            fail: () => reject(new Error('无法保存临时人像，请检查小程序存储空间。')) })
        } catch (_) { reject(new Error('无法读取服务返回的人像。')) }
      },
      fail(err) {
        console.warn('Image upload failed', err.errMsg)
        reject(new Error(remote ? '无法连接' + name + '，请检查 SSH 隧道和云端服务。' : device ? '请检查局域网调试连接。' : '请检查本地图像服务。'))
      }
    })
  })
}
function cleanup(path) {
  if (path) wx.getFileSystemManager().unlink({ filePath: path, fail() {} })
}
module.exports = { serverInfo, segment, skinPreview: path => segment(path, true), cleanup, isDevice }
