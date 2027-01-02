const { findSpec, dimensions, colors } = require('../../utils/specs')
Page({
  data: { spec: null, size: '', colors },
  onLoad(options) {
    const spec = findSpec(options.id)
    if (!spec) { wx.navigateBack(); return }
    this.setData({ spec, size: dimensions(spec) })
  },
  choose(e) {
    const source = e.currentTarget.dataset.source
    wx.chooseMedia({ count: 1, mediaType: ['image'], sourceType: [source], sizeType: ['original'],
      success: res => {
        const file = res.tempFiles[0]
        if (!file) return
        getApp().globalData.draft = { specId: this.data.spec.id, path: file.tempFilePath }
        wx.navigateTo({ url: '/pages/preview/preview' })
      },
      fail: err => { if (!String(err.errMsg).includes('cancel')) wx.showToast({ title: '无法选择照片，请检查权限', icon: 'none' }) }
    })
  }
})
