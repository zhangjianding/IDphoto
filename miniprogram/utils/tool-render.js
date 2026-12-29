function crop(ctx, image, x, y, width, height) {
  const ratio = width / height
  let sw = image.width, sh = image.height
  if (sw / sh > ratio) sw = sh * ratio
  else sh = sw / ratio
  ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, width, height)
}
function draw(canvas, path, options) {
  return new Promise((resolve, reject) => {
    const { width, height, quality, print, cellWidth, cellHeight } = options
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    const image = canvas.createImage()
    image.onerror = reject
    image.onload = () => {
      try {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, width, height)
        if (print) {
          const gap = 12
          const cols = Math.floor((width + gap) / (cellWidth + gap))
          const rows = Math.floor((height + gap) / (cellHeight + gap))
          const left = Math.floor((width - (cols * cellWidth + (cols - 1) * gap)) / 2)
          const top = Math.floor((height - (rows * cellHeight + (rows - 1) * gap)) / 2)
          for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) crop(ctx, image, left + x * (cellWidth + gap), top + y * (cellHeight + gap), cellWidth, cellHeight)
        } else if (options.preserve) ctx.drawImage(image, 0, 0, width, height)
        else crop(ctx, image, 0, 0, width, height)
        wx.canvasToTempFilePath({ canvas, fileType: 'jpg', quality, destWidth: width, destHeight: height, success: r => resolve(r.tempFilePath), fail: reject })
      } catch (err) { reject(err) }
    }
    image.src = path
  })
}
module.exports = { draw }
