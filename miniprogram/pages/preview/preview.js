const { findSpec, dimensions, colors } = require('../../utils/specs')
const { render } = require('../../utils/render')
const processing = require('../../utils/processing')
const history = require('../../utils/history')
const records = require('../../utils/records')
Page({
  data: { spec: null, size: '', background: '', preview: '', enhancedPreview: '', enhancing: false, sourcePath: '', busy: true, failed: false, error: '', zoom: 1 },
  onLoad() {
    this.draft = getApp().globalData.draft
    const spec = this.draft && findSpec(this.draft.specId)
    if (!spec) { wx.navigateBack(); return }
    this.setData({ spec, size: dimensions(spec), background: spec.backgrounds[0], sourcePath: this.draft.path })
  },
  onReady() {
    if (!this.data.spec) return
    wx.createSelectorQuery().in(this).select('#canvas').fields({ node: true, size: true }).exec(res => {
      if (!res[0] || !res[0].node) { this.setData({ busy: false, failed: true, error: '预览画布初始化失败，请返回后重试。' }); return }
      this.canvas = res[0].node
      this.requestSegment()
    })
  },
  requestSegment() {
    let server
    try { server = processing.serverInfo() } catch (err) {
      this.setData({ busy: false, failed: true, error: err.message })
      return
    }
    this.setData({ remote: !!server.remote })
    if ((server.remote || processing.isDevice()) && !this.lanConsented) {
      wx.showModal({ title: server.name + '照片处理', content: server.remote ? '将通过 SSH 隧道把照片上传到' + server.name + '服务器进行抠图，是否继续？' : '将通过当前局域网把照片发送到电脑上的图像服务。请仅在可信网络中继续。',
        success: r => {
          if (r.confirm) { this.lanConsented = true; this.segment() }
          else this.setData({ busy: false, failed: true, error: '已取消照片处理。' })
        },
        fail: () => this.setData({ busy: false, failed: true, error: '无法显示处理确认，请重试。' }) })
    } else this.segment()
  },
  async segment() {
    if (!this.canvas || this.segmenting) return
    this.segmenting = true
    this.setData({ busy: true, failed: false, error: '', preview: '' })
    try {
      const path = await processing.segment(this.draft.path)
      if (this.unloaded) { processing.cleanup(path); return }
      processing.cleanup(this.cutout)
      this.cutout = path
      await this.draw()
    } catch (err) {
      if (!this.unloaded) this.setData({ busy: false, failed: true, error: err.message || '人像处理失败，请重试。' })
    } finally { this.segmenting = false }
  },
  async draw() {
    if (!this.cutout || !this.canvas) return
    this.setData({ busy: true })
    try {
      const preview = await render(this.canvas, this.cutout, this.data.spec, this.data.zoom, colors[this.data.background])
      let enhancedPreview = ''
      if (this.skinCutout) {
        try { enhancedPreview = await render(this.canvas, this.skinCutout, this.data.spec, this.data.zoom, colors[this.data.background]) } catch (_) {}
      }
      if (!this.unloaded) this.setData({ preview, enhancedPreview, busy: false, failed: false })
    } catch (_) {
      if (!this.unloaded) this.setData({ busy: false, failed: true, preview: '', error: '预览合成失败，请重新选图。' })
    }
  },
  pickColor(e) {
    if (this.data.busy || this.data.enhancing) return
    const background = e.currentTarget.dataset.color
    if (background === this.data.background) return
    this.setData({ background })
    if (this.cutout) this.draw()
  },
  zoomChange(e) {
    if (this.data.busy || this.data.enhancing) return
    this.setData({ zoom: Number(e.detail.value) / 100 })
    if (this.cutout && !this.data.busy) this.draw()
  },
  async enhance() {
    if (!this.cutout || this.data.spec.restricted || this.data.busy || this.data.enhancing) return
    this.setData({ enhancing: true })
    try {
      if (!this.skinCutout) {
        const path = await processing.skinPreview(this.cutout)
        if (this.unloaded) { processing.cleanup(path); return }
        this.skinCutout = path
      }
      await this.draw()
    } catch (err) {
      if (!this.unloaded) wx.showToast({ title: err.message || '肤质预览生成失败', icon: 'none' })
    } finally { if (!this.unloaded) this.setData({ enhancing: false }) }
  },
  openComparison(e) {
    const urls = [this.data.preview, this.data.enhancedPreview]
    const index = Number(e.currentTarget.dataset.index)
    if (!urls[index] || urls.some(url => !url)) return
    wx.previewImage({ current: urls[index], urls, showmenu: false })
  },
  unlockSkin() { wx.showModal({ title: '付费优化', content: '支付功能尚未开通。你可以继续保存免费普通版。', showCancel: false }) },
  edit() { wx.showModal({ title: '正装换装', content: '换装功能将在后续开放。', showCancel: false }) },
  retake() { wx.navigateBack() },
  save() {
    if (!this.data.preview || this.data.busy || this.data.failed) return
    wx.saveImageToPhotosAlbum({ filePath: this.data.preview,
      success: () => {
        try { history.add(this.data.preview, this.data.spec.name, this.data.size) } catch (_) {}
        try { records.add(this.data.spec.name, this.data.size) } catch (_) {}
        wx.showToast({ title: '已保存到相册', icon: 'success' })
      },
      fail: err => {
        if (String(err.errMsg).includes('auth') || String(err.errMsg).includes('deny')) {
          wx.showModal({ title: '需要相册权限', content: '请在设置中允许保存到相册。', success: r => { if (r.confirm) wx.openSetting({}) } })
        } else wx.showToast({ title: '保存失败，请重试', icon: 'none' })
      }
    })
  },
  onUnload() { this.unloaded = true; processing.cleanup(this.cutout); processing.cleanup(this.skinCutout) }
})
