const history = require('../../utils/history')
Page({
  data: { entries: [] },
  onShow() { this.setData({ entries: history.list() }) },
  save(e) {
    const item = this.data.entries.find(x => x.id === e.currentTarget.dataset.id)
    if (!item) return
    wx.saveImageToPhotosAlbum({ filePath: item.path, success: () => wx.showToast({ title: '已保存到相册' }),
      fail: () => wx.showModal({ title: '保存失败', content: '请检查相册权限后重试。', success: r => { if (r.confirm) wx.openSetting({}) } }) })
  },
  remove(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({ title: '删除照片', content: '将从小程序本地记录中删除此照片。', success: r => {
      if (r.confirm) { history.remove(id); this.setData({ entries: history.list() }) }
    } })
  },
  home() { wx.navigateBack() }
})
