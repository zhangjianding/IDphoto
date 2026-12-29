const { specs, featured, dimensions } = require('../../utils/specs')
Page({
  data: { groups: Object.keys(featured), active: 0, query: '', visible: [] },
  onLoad() { this.refresh() },
  refresh() {
    const q = this.data.query.trim().toLowerCase()
    const list = q ? specs.filter(s => `${s.name} ${s.group || ''} ${s.mm || ''} ${s.width} ${s.height} ${s.backgrounds.join(' ')}`.toLowerCase().includes(q)) : featured[this.data.groups[this.data.active]].map(id => specs.find(s => s.id === id)).filter(Boolean)
    this.setData({ visible: list.map(s => ({ ...s, reference: s.id.startsWith('scene-'), size: dimensions(s), colorsText: s.backgrounds.join(' / ') })) })
  },
  selectGroup(e) { this.setData({ active: Number(e.currentTarget.dataset.index), query: '' }); this.refresh() },
  search(e) { this.setData({ query: e.detail.value }); this.refresh() },
  openSpec(e) { wx.navigateTo({ url: `/pages/source/source?id=${e.currentTarget.dataset.id}` }) }
})
