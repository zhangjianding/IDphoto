const { draw } = require('../../utils/tool-render')
const names = { background: '证件照换底色', suit: '正装换装', compress: '照片压缩', resize: '改尺寸', print: '排版打印' }
const cells = [ { name: '一寸', width: 295, height: 413 }, { name: '小二寸', width: 413, height: 531 }, { name: '二寸', width: 413, height: 579 } ]
Page({
  data: { type: '', name: '', path: '', result: '', width: 295, height: 413, quality: 80, cells, cellIndex: 0, busy: false, fileSize: '' },
  onLoad(options) {
    const type = names[options.type] ? options.type : 'resize'
    const width = Number(options.width), height = Number(options.height)
    this.targetSize = width > 0 && height > 0 ? { width, height } : null
    this.setData({ type, name: names[type], ...(this.targetSize || {}) })
    wx.setNavigationBarTitle({ title: names[type] })
  },
  onReady() {
    wx.createSelectorQuery().in(this).select('#canvas').fields({ node: true, size: true }).exec(r => { if (r[0]) this.canvas = r[0].node })
  },
  choose(e) {
    const source = e.currentTarget.dataset.source
    wx.chooseMedia({ count: 1, mediaType: ['image'], sourceType: [source], sizeType: ['original'], success: r => {
      const path = r.tempFiles[0].tempFilePath
      if (this.data.type === 'background') {
        getApp().globalData.draft = { specId: 'one', path }
        wx.navigateTo({ url: '/pages/preview/preview' })
        return
      }
      wx.getImageInfo({ src: path, success: info => {
        const scale = Math.min(1, 4096 / info.width, 4096 / info.height, Math.sqrt(16000000 / (info.width * info.height)))
        this.setData({ path, result: '', ...(this.targetSize || { width: Math.max(1, Math.round(info.width * scale)), height: Math.max(1, Math.round(info.height * scale)) }), fileSize: '' })
      },
        fail: () => wx.showToast({ title: '无法读取照片', icon: 'none' }) })
    }, fail: err => { if (!String(err.errMsg).includes('cancel')) wx.showToast({ title: '选择照片失败', icon: 'none' }) } })
  },
  inputWidth(e) { this.setData({ width: e.detail.value, result: '' }) },
  inputHeight(e) { this.setData({ height: e.detail.value, result: '' }) },
  qualityChange(e) { this.setData({ quality: Number(e.detail.value), result: '' }) },
  cellChange(e) { this.setData({ cellIndex: Number(e.detail.value), result: '' }) },
  async generate() {
    if (!this.canvas || !this.data.path || this.data.busy) return
    const { type, quality } = this.data
    const width = Number(this.data.width), height = Number(this.data.height)
    if (type !== 'print' && (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 4096 || height > 4096 || width * height > 16000000)) {
      wx.showToast({ title: '请输入有效像素尺寸', icon: 'none' }); return
    }
    const cell = cells[this.data.cellIndex]
    this.setData({ busy: true })
    try {
      const result = await draw(this.canvas, this.data.path, { width: type === 'print' ? 1800 : width, height: type === 'print' ? 1200 : height,
        quality: quality / 100, preserve: type === 'compress', print: type === 'print', cellWidth: cell.width, cellHeight: cell.height })
      const info = await new Promise((resolve, reject) => wx.getFileInfo({ filePath: result, success: resolve, fail: reject }))
      this.setData({ result, fileSize: `${(info.size / 1024).toFixed(1)} KB`, busy: false })
    } catch (_) { this.setData({ busy: false }); wx.showToast({ title: '生成失败，请重试', icon: 'none' }) }
  },
  save() {
    if (!this.data.result) return
    wx.saveImageToPhotosAlbum({ filePath: this.data.result, success: () => wx.showToast({ title: '已保存到相册' }),
      fail: () => wx.showModal({ title: '保存失败', content: '请检查相册权限。', success: r => { if (r.confirm) wx.openSetting({}) } }) })
  }
})
