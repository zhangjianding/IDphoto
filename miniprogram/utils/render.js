// Composite the transparent person image over the chosen color at export size.
function render(canvas, path, spec, zoom, backgroundColor) {
  return new Promise((resolve, reject) => {
    let finished = false
    const finish = (error, path) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(path)
    }
    canvas.width = spec.width
    canvas.height = spec.height
    const ctx = canvas.getContext('2d')
    const img = canvas.createImage()
    const timer = setTimeout(() => finish(new Error('预览合成超时')), 30000)
    img.onload = () => {
      if (finished) return
      try {
        const ratio = spec.width / spec.height
        let sw = img.width, sh = img.height
        if (sw / sh > ratio) sw = sh * ratio
        else sh = sw / ratio
        sw /= zoom; sh /= zoom
        ctx.clearRect(0, 0, spec.width, spec.height)
        if (backgroundColor) {
          ctx.fillStyle = backgroundColor
          ctx.fillRect(0, 0, spec.width, spec.height)
        }
        ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, spec.width, spec.height)
        wx.canvasToTempFilePath({ canvas, fileType: 'jpg', quality: 0.95, destWidth: spec.width, destHeight: spec.height,
          success: r => finish(null, r.tempFilePath), fail: err => finish(err || new Error('预览导出失败')) })
      } catch (err) { finish(err) }
    }
    img.onerror = err => finish(err || new Error('无法读取人像'))
    try { img.src = path } catch (err) { finish(err) }
  })
}
module.exports = { render }
