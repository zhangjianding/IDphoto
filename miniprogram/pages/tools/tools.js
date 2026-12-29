Page({
  data: { tools: [
    { id: 'suit', name: '正装换装', icon: 'suit', desc: '为照片搭配正装' },
    { id: 'compress', name: '照片压缩', icon: 'compress', desc: '调整文件大小' },
    { id: 'resize', name: '改尺寸', icon: 'resize', desc: '自定义像素尺寸' },
    { id: 'print', name: '排版打印', icon: 'print', desc: '生成六寸打印排版' }
  ] },
  open(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: id === 'check' ? '/pages/check/check' : `/pages/tool/tool?type=${id}` })
  }
})
