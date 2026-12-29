// Official requirements vary by year and region. See PROJECT_PLAN.md for sources.
const specs = [
  { id: 'civil26', group: '考试报名', name: '国考源照片', width: 295, height: 413, minimum: true, backgrounds: ['蓝底', '白底'], restricted: true, note: '2026 年源照片最低尺寸。不得美化修饰，须使用官方工具处理。' },
  { id: 'software26', group: '考试报名', name: '软考 · 南京考区', width: 295, height: 413, minimum: true, backgrounds: ['白底'], restricted: true, note: '2026 年上半年要求，头部约占照片尺寸的 2/3。请核对当期公告。' },
  { id: 'usvisa', group: '签证办理', name: '美国签证数字照', width: 600, height: 600, max: 1200, backgrounds: ['白底', '近白底'], restricted: true, note: '正方形，JPEG 不超过 240 KB。不得数字美化，需符合签证照片构图要求。' },
  { id: 'resume1', group: '简历求职', name: '一寸简历照', width: 295, height: 413, mm: '25 × 35 mm', backgrounds: ['白底', '浅蓝底', '蓝底'], note: '推荐尺寸，约 300 dpi。请按招聘方要求选择底色。' },
  { id: 'resume2', group: '简历求职', name: '二寸简历照', width: 413, height: 579, mm: '35 × 49 mm', backgrounds: ['白底', '蓝底'], note: '推荐尺寸，约 300 dpi。请按招聘方要求选择底色。' }
]
const colors = { '白底': '#ffffff', '近白底': '#f8f8f5', '浅蓝底': '#78b9e7', '蓝底': '#438ed2', '红底': '#e84848' }
function dimensions(s) { return `${s.minimum ? '≥ ' : ''}${s.width} × ${s.height} px${s.max ? ' 起' : ''}` }
function findSpec(id) { return specs.find(s => s.id === id) }
module.exports = { specs, colors, dimensions, findSpec, groups: ['考试报名', '签证办理', '简历求职'] }
