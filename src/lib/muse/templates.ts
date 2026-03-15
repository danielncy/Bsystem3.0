// MUSE style templates — shared between client and server
export const STYLE_TEMPLATES = {
  'bold-text-dark': {
    name: '暗黑质感',
    description: '深色工业质感背景 — 适合大字白色文字覆盖',
  },
  'object-comparison': {
    name: '对比图',
    description: '左右对比视觉 — 用图像讲故事',
  },
  'real-world-text': {
    name: '街头感',
    description: '电影感街头摄影背景 — 氛围感强',
  },
  'clean-quote-card': {
    name: '简约卡片',
    description: '白色/浅色极简背景 — 适合金句覆盖',
  },
  'diagram-infographic': {
    name: '手绘风',
    description: '手绘素描风格背景 — 教育感、分享感',
  },
} as const

export type StyleTemplateKey = keyof typeof STYLE_TEMPLATES
