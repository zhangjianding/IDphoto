Page({
  data: { width: '295', height: '413', maxKB: '', photo: null, result: [] },
  field(e) { this.setData({ [e.currentTarget.dataset.field]: e.detail.value, result: [] }) },
  choose() {
    wx.chooseMedia({ count: 1, mediaType: ['image'], sourceType: ['album', 'camera'], sizeType: ['original'], success: r => {
      const path = r.tempFiles[0].tempFilePath
      wx.getImageInfo({ src: path, success: info => {
        wx.getFileInfo({ filePath: path, success: file => this.setData({ photo: { path, width: info.width, height: info.height, kb: file.size / 1024, type: info.type || '' }, result: [] }),
          fail: () => wx.showToast({ title: '读取照片失败', icon: 'none' }) })
      }, fail: () => wx.showToast({ title: '读取照片失败', icon: 'none' }) })
    } })
  },
  check() {
    const { photo } = this.data
    const w = Number(this.data.width), h = Number(this.data.height), kb = Number(this.data.maxKB)
    if (!photo || !Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || (this.data.maxKB && (!Number.isFinite(kb) || kb <= 0))) {
      wx.showToast({ title: '请填写有效规格并选择照片', icon: 'none' }); return
    }
    const result = [{ label: '像素尺寸', ok: photo.width === w && photo.height === h, detail: `${photo.width} × ${photo.height} px` }]
    if (kb) result.push({ label: '文件大小', ok: photo.kb <= kb, detail: `${photo.kb.toFixed(1)} KB` })
    this.setData({ result })
  },
  resize() {
    const w = Number(this.data.width), h = Number(this.data.height)
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1) { wx.showToast({ title: '请填写有效尺寸', icon: 'none' }); return }
    wx.navigateTo({ url: `/pages/tool/tool?type=resize&width=${w}&height=${h}` })
  }
})
