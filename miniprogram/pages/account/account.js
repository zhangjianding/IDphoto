const records = require('../../utils/records')
const photos = require('../../utils/history')
Page({
  data: { type: '', entries: [], faq: [
    { q: '如何更换背景颜色？', a: '选择规格并拍照或选图，在预览页点击所需底色。' },
    { q: '照片尺寸如何选择？', a: '可从热门尺寸或热门场景选择。报名和证件照片请核对机构公布的要求。' },
    { q: '照片保存在哪里？', a: '保存到相册后，可在我的照片中查看本地保存的副本。' },
    { q: '背景处理失败怎么办？', a: '请确认开发时图像服务正在运行，检查页面提示后重试。' }
  ] },
  onLoad(options) {
    const type = options.type
    const titles = { records: '制作记录', orders: '我的订单', faq: '常见问题', privacy: '隐私政策 / 用户协议', settings: '设置' }
    wx.setNavigationBarTitle({ title: titles[type] || '我的' })
    this.setData({ type, entries: type === 'records' ? records.list() : [] })
  },
  clearLocal() {
    wx.showModal({ title: '清理本地记录', content: '将删除小程序内的照片副本和制作记录，手机相册中的照片不受影响。', success: r => {
      if (!r.confirm) return
      photos.list().forEach(item => photos.remove(item.id))
      records.clear()
      wx.showToast({ title: '已清理', icon: 'success' })
    } })
  }
})
