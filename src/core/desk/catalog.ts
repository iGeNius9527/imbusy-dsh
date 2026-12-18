import { briefs, type ProjectId } from './briefs.ts'

export { briefs, type ProjectId }
export type Text = readonly [zh: string, en: string]
export type Lang = 0 | 1
export type Mode = 'explore' | 'kanban'
export type SceneId = 'simple' | 'software' | 'parallel' | 'handoff' | 'rush'
export const ids: SceneId[] = ['simple', 'software', 'parallel', 'handoff', 'rush']
export type ManifestFile =
  | 'lines.csv'
  | 'orders.json'
  | 'holds.csv'
  | 'auth.ndj'
  | 'boxes.csv'
  | 'packed.csv'
  | 'track.csv'
export interface Route {
  from: number
  to: number
  file: ManifestFile
  name: Text
  sender: number
  receiver: number
}

export interface Scene {
  id: SceneId
  title: Text
  category: Text
  objective: Text
  outcome: Text
  size: number
  teams: ProjectId[]
  routes: Route[]
}

const orderList: Route = {
  from: 0,
  to: 1,
  file: 'lines.csv',
  name: ['订单清单', 'Order list'],
  sender: 2,
  receiver: 0,
}
export const scenes: Record<SceneId, Scene> = {
  simple: {
    id: 'simple',
    title: ['店铺促销短片', 'Store video'],
    category: ['简单任务', 'One task'],
    objective: [
      '文案、分镜、剪辑，三人接力制作一条周末短片',
      'Write, illustrate and edit a weekend promotion.',
    ],
    outcome: ['促销短片已通过手机试播', 'The video passed the phone preview.'],
    size: 3,
    teams: ['store-video'],
    routes: [],
  },
  software: {
    id: 'software',
    title: ['订单系统升级', 'Order system upgrade'],
    category: ['软件开发', 'Software'],
    objective: [
      '修复重复下单，跟进开发、测试、审查和上线',
      'Fix duplicate orders, test, review and roll out.',
    ],
    outcome: ['修复已上线，连点两次只生成一笔订单', 'Fix released. Two clicks now create one order.'],
    size: 8,
    teams: ['order-service'],
    routes: [],
  },
  parallel: {
    id: 'parallel',
    title: ['开店准备', 'Shop preparations'],
    category: ['多项目并行', 'Parallel projects'],
    objective: [
      '接单、库存和通知团队同时做准备，互不等待',
      'Sales, stock and notifications work independently.',
    ],
    outcome: ['三个项目均已准备就绪', 'All three teams are ready.'],
    size: 5,
    teams: ['order-hub', 'stock-hold', 'ship-notice'],
    routes: [],
  },
  handoff: {
    id: 'handoff',
    title: ['接单与备货', 'Reserve stock'],
    category: ['团队交接', 'Team handoff'],
    objective: ['销售发出订单清单，库存团队按清单留货', 'Sales hands the order list to the stock team.'],
    outcome: ['库存团队已按清单留货', 'Stock reserved for the orders received.'],
    size: 5,
    teams: ['order-hub', 'stock-hold'],
    routes: [orderList],
  },
  rush: {
    id: 'rush',
    title: ['从下单到发货', 'From order to delivery'],
    category: ['跨公司协作', 'Partner companies'],
    objective: [
      '商店接单，银行确认付款，仓库打包，快递揽件后通知买家',
      'Pack paid orders with stock and notify buyers after pickup.',
    ],
    outcome: ['所有已揽收的包裹都已通知买家', 'One notice per tracked parcel.'],
    size: 8,
    teams: ['order-hub', 'stock-hold', 'pay-guard', 'pick-wave', 'label-desk', 'ship-notice'],
    routes: [
      orderList,
      { from: 0, to: 2, file: 'orders.json', name: ['应付金额', 'Amounts due'], sender: 1, receiver: 0 },
      { from: 1, to: 3, file: 'holds.csv', name: ['备货单', 'Stock list'], sender: 2, receiver: 1 },
      { from: 2, to: 3, file: 'auth.ndj', name: ['付款回执', 'Payment receipts'], sender: 2, receiver: 4 },
      { from: 3, to: 4, file: 'boxes.csv', name: ['包裹清单', 'Parcel list'], sender: 2, receiver: 0 },
      { from: 3, to: 5, file: 'packed.csv', name: ['已打包订单', 'Packed orders'], sender: 2, receiver: 1 },
      { from: 4, to: 5, file: 'track.csv', name: ['快递单号', 'Tracking numbers'], sender: 2, receiver: 4 },
    ],
  },
}

export const phases: Record<'studio' | 'dev' | 'shop', Text[]> = {
  studio: [
    ['文案', 'Script'],
    ['画面', 'Art'],
    ['剪辑', 'Edit'],
    ['播放', 'Playback'],
    ['试播', 'Preview'],
  ],
  dev: [
    ['复现', 'Triage'],
    ['开发', 'Develop'],
    ['接口', 'API'],
    ['前端', 'Frontend'],
    ['测试', 'Test'],
  ],
  shop: [
    ['准备', 'Plan'],
    ['处理', 'Process'],
    ['交接', 'Share'],
    ['更新', 'Update'],
    ['核对', 'Check'],
  ],
}

export function phaseOf(id: ProjectId, index: number) {
  return (
    id === 'store-video'
      ? [0, 1, 2, 2, 3, 4, 1, 2, 3, 0, 1, 2, 3, 4, 1, 2, 3, 3, 4, 0, 0, 1, 2, 4]
      : [0, 1, 2, 3, 4, 1, 2, 1, 4, 0, 1, 2, 3, 4, 3, 2, 1, 4, 3, 4, 0, 1, 2, 3]
  )[index]!
}

const files = [
  'docs/{x}.md',
  'src/{x}.rs',
  'api/{x}.go',
  'web/{x}.tsx',
  'tests/test_{x}.py',
  'db/{x}.sql',
  'sdk/{x}.py',
  'batch/{x}.cpp',
  'alerts/{x}.yml',
  'schema/{x}.proto',
  'io/{x}.zig',
  'audit/{x}.sql',
  'guides/{x}.md',
  'access/{x}.yml',
  'mac/{x}.swift',
  'android/{x}.kt',
  'charts/{x}.wgsl',
  'bench/{x}.rs',
  'cli/{x}.ts',
  'deploy/{x}.yml',
  'research/{x}.md',
  'review/{x}.rs',
  'compat/{x}.go',
  'a11y/{x}.tsx',
]
const film = [
  'offer.md',
  'mugs.svg',
  'weekend.mp4',
  'music.wav',
  'player.ts',
  'preview.md',
  'frames.pdf',
  'voice.wav',
  'copy.md',
  'brief.md',
  'light.blend',
  'layers.exr',
  'palette.ocio',
  'levels.csv',
  'cover.png',
  'trailer.mov',
  'effects.wav',
  'captions.vtt',
  'stream.m3u8',
  'survey.md',
  'credits.csv',
  'shop.svg',
  'clean.wav',
  'mobile.mp4',
]
export function artifact(id: ProjectId, slot: number) {
  return id === 'store-video' ? film[slot]! : files[slot]!.replace('{x}', briefs[id].stem)
}
export const isScene = (id: unknown): id is SceneId => ids.some((key) => key === id)
export const clipSize = (n: number) => (Number.isFinite(n) ? Math.min(24, Math.max(1, Math.round(n))) : 8)
