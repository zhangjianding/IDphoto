// Composite the transparent person image over the chosen color at export size.
function render(canvas, path, spec, zoom, backgroundColor) {
  return new Promise((resolve, reject) => {
    canvas.width = spec.width
    canvas.height = spec.height
    const ctx = canvas.getContext('2d')
    const img = canvas.createImage()
    img.onload = () => {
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
          success: r => resolve(r.tempFilePath), fail: reject })
      } catch (err) { reject(err) }
    }
    img.onerror = reject
    img.src = path
  })
}
module.exports = { render }
