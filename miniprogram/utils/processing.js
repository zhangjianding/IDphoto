function isDevice() {
  return wx.getSystemInfoSync().platform !== 'devtools'
}
function segment(path, skin = false) {
  let config
  try {
    config = require('./config')
  } catch (_) {
    return Promise.reject(new Error('尚未生成本地图像服务配置，请先运行 start-image-service.ps1。'))
  }
  const { segmentationUrl, lanUrl, devKey } = config
  const device = isDevice()
  return new Promise((resolve, reject) => {
    const url = device ? lanUrl : segmentationUrl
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
        reject(new Error(device ? '手机无法连接电脑的图像服务。请确认同一局域网并使用开发工具的局域网调试。' : '无法连接本地图像服务，请确认服务正在运行后重试。'))
      }
    })
  })
}
function cleanup(path) {
  if (path) wx.getFileSystemManager().unlink({ filePath: path, fail() {} })
}
module.exports = { segment, skinPreview: path => segment(path, true), cleanup, isDevice }
