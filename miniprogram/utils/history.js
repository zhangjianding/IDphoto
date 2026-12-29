const key = 'idPhotoHistory'
function list() { return wx.getStorageSync(key) || [] }
function remove(id) {
  const entries = list()
  const item = entries.find(e => e.id === id)
  if (item) { try { wx.getFileSystemManager().unlinkSync(item.path) } catch (_) {} }
  wx.setStorageSync(key, entries.filter(e => e.id !== id))
}
function add(path, specName, size) {
  const id = String(Date.now()) + String(Math.floor(Math.random() * 10000))
  const target = `${wx.env.USER_DATA_PATH}/photo-${id}.jpg`
  wx.getFileSystemManager().copyFileSync(path, target)
  const entry = { id, path: target, specName, size, date: new Date().toLocaleDateString() }
  const entries = list()
  wx.setStorageSync(key, [entry, ...entries])
  return entry
}
module.exports = { list, add, remove }
