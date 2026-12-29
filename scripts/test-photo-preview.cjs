const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

function loadModule(relativePath, globals = {}) {
  const source = fs.readFileSync(path.join(__dirname, '..', relativePath), 'utf8')
  const module = { exports: {} }
  vm.runInNewContext(source, { module, exports: module.exports, setTimeout, clearTimeout, ...globals })
  return module.exports
}

test('preview processing loads without a local configuration', async () => {
  const processing = loadModule('miniprogram/utils/processing.js', {
    require() { throw new Error('Module not found') }
  })
  await assert.rejects(processing.segment('photo.jpg'), /尚未生成本地图像服务配置/)
})

test('preview export resolves after the canvas image loads', async () => {
  const image = { width: 600, height: 800 }
  Object.defineProperty(image, 'src', { set() { image.onload() } })
  const context = { clearRect() {}, fillRect() {}, drawImage() {} }
  const canvas = { getContext: () => context, createImage: () => image }
  const { render } = loadModule('miniprogram/utils/render.js', {
    wx: { canvasToTempFilePath: options => options.success({ tempFilePath: 'preview.jpg' }) }
  })
  assert.equal(await render(canvas, 'cutout.png', { width: 295, height: 413 }, 1, '#fff'), 'preview.jpg')
})

test('preview export rejects if image loading stalls', async () => {
  let expire
  const { render } = loadModule('miniprogram/utils/render.js', {
    setTimeout(callback) { expire = callback; return 1 },
    clearTimeout() {}
  })
  const canvas = { getContext: () => ({}), createImage: () => ({}) }
  const pending = render(canvas, 'cutout.png', { width: 295, height: 413 }, 1, '#fff')
  expire()
  await assert.rejects(pending, /预览合成超时/)
})
