const key = 'idPhotoCreationRecords'
function list() { return wx.getStorageSync(key) || [] }
function add(name, size) {
  const entry = { id: String(Date.now()), name, size, date: new Date().toLocaleString() }
  wx.setStorageSync(key, [entry, ...list()].slice(0, 200))
}
function clear() { wx.removeStorageSync(key) }
module.exports = { list, add, clear }
