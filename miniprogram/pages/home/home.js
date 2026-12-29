const { specs, groups, dimensions } = require('../../utils/specs')
Page({
  data: { groups, active: 0, query: '', visible: [] },
  onLoad() { this.refresh() },
  refresh() {
    const q = this.data.query.trim().toLowerCase()
    const list = specs.filter(s => q ? `${s.name} ${s.group} ${s.width} ${s.height} ${s.backgrounds.join(' ')}`.toLowerCase().includes(q) : s.group === groups[this.data.active])
    this.setData({ visible: list.map(s => ({ ...s, size: dimensions(s), colorsText: s.backgrounds.join(' / ') })) })
  },
  selectGroup(e) { this.setData({ active: Number(e.currentTarget.dataset.index), query: '' }); this.refresh() },
  search(e) { this.setData({ query: e.detail.value }); this.refresh() },
  openSpec(e) { wx.navigateTo({ url: `/pages/source/source?id=${e.currentTarget.dataset.id}` }) },
  history() { wx.navigateTo({ url: '/pages/history/history' }) }
})
