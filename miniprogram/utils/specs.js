// Official requirements vary by year and region. See PROJECT_PLAN.md for sources.
const specs = [
  { id: 'small1', name: '小一寸', mm: '22 × 32 mm', width: 260, height: 378, backgrounds: ['白底', '蓝底', '红底'], note: '按 300 dpi 换算的常用尺寸，请确认用途要求。' },
  { id: 'one', name: '一寸', mm: '25 × 35 mm', width: 295, height: 413, backgrounds: ['白底', '蓝底', '红底'], note: '按 300 dpi 换算的常用尺寸，请确认用途要求。' },
  { id: 'large1', name: '大一寸', mm: '33 × 48 mm', width: 390, height: 567, backgrounds: ['白底', '蓝底', '红底'], note: '按 300 dpi 换算的常用尺寸，请确认用途要求。' },
  { id: 'small2', name: '小二寸', mm: '35 × 45 mm', width: 413, height: 531, backgrounds: ['白底', '蓝底', '红底'], note: '按 300 dpi 换算的常用尺寸，请确认用途要求。' },
  { id: 'two', name: '二寸', mm: '35 × 49 mm', width: 413, height: 579, backgrounds: ['白底', '蓝底', '红底'], note: '按 300 dpi 换算的常用尺寸，请确认用途要求。' },
  { id: 'scene-resume', name: '简历', width: 295, height: 413, mm: '25 × 35 mm', backgrounds: ['白底', '浅蓝底', '蓝底'], note: '简历推荐规格，具体要求以招聘方为准。' },
  { id: 'scene-student', name: '学生证', width: 295, height: 413, mm: '25 × 35 mm', backgrounds: ['蓝底', '白底'], restricted: true, note: '学生证推荐规格，具体尺寸和底色以学校要求为准。' },
  { id: 'scene-work', name: '工作证', width: 295, height: 413, mm: '25 × 35 mm', backgrounds: ['白底', '蓝底'], note: '工作证推荐规格，具体要求以单位为准。' },
  { id: 'scene-qualification', name: '职业资格考试', width: 295, height: 413, mm: '25 × 35 mm', backgrounds: ['白底', '蓝底'], restricted: true, note: '此为通用参考尺寸。不同考试要求不同，请核对报名公告，禁止美化时使用真实原照。' },
  { id: 'civil26', group: '考试报名', name: '国考源照片', width: 295, height: 413, minimum: true, backgrounds: ['蓝底', '白底'], restricted: true, note: '2026 年源照片最低尺寸。不得美化修饰，须使用官方工具处理。' },
  { id: 'software26', group: '考试报名', name: '软考 · 南京考区', width: 295, height: 413, minimum: true, backgrounds: ['白底'], restricted: true, note: '2026 年上半年要求，头部约占照片尺寸的 2/3。请核对当期公告。' },
  { id: 'usvisa', group: '签证办理', name: '美国签证数字照', width: 600, height: 600, max: 1200, backgrounds: ['白底', '近白底'], restricted: true, note: '正方形，JPEG 不超过 240 KB。不得数字美化，需符合签证照片构图要求。' },
  { id: 'resume1', group: '简历求职', name: '一寸简历照', width: 295, height: 413, mm: '25 × 35 mm', backgrounds: ['白底', '浅蓝底', '蓝底'], note: '推荐尺寸，约 300 dpi。请按招聘方要求选择底色。' },
  { id: 'resume2', group: '简历求职', name: '二寸简历照', width: 413, height: 579, mm: '35 × 49 mm', backgrounds: ['白底', '蓝底'], note: '推荐尺寸，约 300 dpi。请按招聘方要求选择底色。' }
]
const colors = { '白底': '#ffffff', '近白底': '#f8f8f5', '浅蓝底': '#78b9e7', '蓝底': '#438ed2', '红底': '#e84848' }
function dimensions(s) { return `${s.minimum ? '≥ ' : ''}${s.width} × ${s.height} px${s.max ? ' 起' : ''}` }
function findSpec(id) { return specs.find(s => s.id === id) }
const featured = {
  '热门尺寸': ['small1', 'one', 'large1', 'small2', 'two'],
  '热门场景': ['scene-resume', 'scene-student', 'scene-work', 'scene-qualification']
}
module.exports = { specs, colors, dimensions, findSpec, featured }
