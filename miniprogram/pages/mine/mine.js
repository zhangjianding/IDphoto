const records = require('../../utils/records')
Page({
  data: { count: 0, quick: [
    { id: 'photos', name: '我的照片', icon: 'photos', desc: '已制作成片' },
    { id: 'records', name: '制作记录', icon: 'records', desc: '查看历史制作记录' }
  ], help: [
    { id: 'faq', name: '常见问题', icon: 'faq', desc: '拍摄规范、审核不通过怎么办' },
    { id: 'contact', name: '联系客服', icon: 'contact', desc: '遇到问题可在线反馈' },
    { id: 'privacy', name: '隐私政策 / 用户协议', icon: 'privacy', desc: '了解照片处理与数据规则' },
    { id: 'settings', name: '设置', icon: 'settings', desc: '缓存清理、消息通知' }
  ] },
  onShow() { this.setData({ count: records.list().length }) },
  open(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: id === 'photos' ? '/pages/history/history' : `/pages/account/account?type=${id}` })
  }
})
