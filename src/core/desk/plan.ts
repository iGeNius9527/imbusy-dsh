import { makeBatch, type Batch } from './batch.ts'
import {
  artifact,
  briefs,
  clipSize,
  phaseOf,
  scenes,
  type Text,
  type ProjectId,
  type Route,
  type SceneId,
  type Scene,
} from './catalog.ts'
import type { Development } from './development-plan.ts'
import type { WorkSpec } from './work.ts'
import { FastRng, mix32 } from '../rng.ts'

// A small discrete-event simulation. Schedule one revision in topological order,
// then project it at a time. A seek and a natural tick always give the same result.
export type Duty =
  | 'prepare'
  | 'work'
  | 'check'
  | 'review'
  | 'changes'
  | 'recheck'
  | 'receive'
  | 'repair'
  | 'verify'
  | 'retry'
export type Cue =
  | 'start'
  | 'progress'
  | 'review'
  | 'changes'
  | 'approved'
  | 'handoff'
  | 'fork'
  | 'join'
  | 'replay'
  | 'rebuild'
  | 'verify'
  | 'accepted'
  | 'release'
export interface Span {
  start: number
  end: number
  kind: Duty
  title: Text
  reason?: Text
  file?: string
}
export interface Assignment {
  key: string
  ticket: string
  team: number
  slot: number
  stage: number
  name: Text
  title: Text
  file: string
  output?: Text
  portrait: number
  spans: Span[]
  before: string[]
  after: string[]
}
export interface Delivery extends Route {
  sent: number
  arrival: number
  repair: number
  resend: number
  verify: number
  accepted: number
  expected: number
  records: number
  affectedOrder: number | null
  issue: Text | null
  correction: Text | null
  source: string
  target: string
  fixer: string
}
export interface Team {
  brief: { title: Text; company: Text; goal: Text; rule: Text; proof: Text }
  id: ProjectId
  index: number
  rows: Assignment[][]
  tasks: Assignment[]
  inputs: Delivery[]
  outputs: Delivery[]
  review: number
  approved: number
  reviewer: Assignment
  author: Assignment
}
export interface Milestone {
  time: number
  kind: Cue
  text: Text
  key: string
  file?: string
}
interface PlanBase {
  size: number
  round: number
  teams: Team[]
  routes: Delivery[]
  events: Milestone[]
  release: number
  duration: number
  byKey: Map<string, Assignment>
}

export interface DemoPlan extends PlanBase {
  scene: Scene
  batch: Batch
  work?: never
}
export type LocalWork = {
  spec: WorkSpec
  development?: Development
  unit: Text
  owners: readonly [Assignment, Assignment]
}
export interface WorkPlan extends PlanBase {
  scene: Omit<Scene, 'id'> & { id: 'work' }
  batch?: never
  work: LocalWork
}
export type Plan = DemoPlan | WorkPlan

const preparations: Partial<Record<ProjectId, Text[]>> = {
  'stock-hold': [
    ['检查库存同步', 'Check stock sync'],
    ['准备拣货单模板', 'Set up picking sheets'],
    ['检查货架编号', 'Check shelf numbers'],
    ['复核留货规则', 'Review hold rules'],
  ],
  'pay-guard': [
    ['核对银行日切时间', 'Check cutoff times'],
    ['检查收款通道', 'Check payment channel'],
    ['同步交易时区', 'Sync transaction time'],
    ['测试回执格式', 'Test receipt format'],
  ],
  'pick-wave': [
    ['盘点包装材料', 'Check supplies'],
    ['准备打印队列', 'Set up print queue'],
    ['检查打包工位', 'Inspect workstations'],
    ['校准电子秤', 'Calibrate scales'],
    ['清点周转箱', 'Count crates'],
    ['检查扫码枪', 'Test scanners'],
    ['核对纸箱规格', 'Check box sizes'],
  ],
  'label-desk': [
    ['核对运费表', 'Check rates'],
    ['连接面单打印机', 'Connect printer'],
    ['检查面单模板', 'Check label layout'],
    ['检查备用纸卷', 'Check spare rolls'],
    ['同步站点信息', 'Sync depot records'],
    ['测试查询链接', 'Test lookup links'],
    ['校验扫码规则', 'Verify barcode rules'],
  ],
  'ship-notice': [
    ['检查短信模板', 'Review text template'],
    ['检查消息通道', 'Check channel'],
    ['预览通知样式', 'Preview message'],
    ['检查去重规则', 'Check deduplication'],
    ['更新收件偏好', 'Sync preferences'],
    ['检查物流链接', 'Check tracking URL'],
    ['检查发送配额', 'Check delivery limit'],
  ],
}

export function planRound(id: SceneId, round = 1, size = scenes[id].size, seed = 42): DemoPlan {
  const scene = scenes[id]
  const batch = makeBatch(seed, round)
  const rng = new FastRng(mix32(seed, round, scene.teams.length))
  const teams: Team[] = []
  const routes: Delivery[] = []
  const byKey = new Map<string, Assignment>()
  const events: Milestone[] = []
  const event = (time: number, kind: Cue, text: Text, key: string, file?: string) =>
    events.push({ time, kind, text, key, file })
  const connect = (a: Assignment, b: Assignment) => {
    if (a === b || a.after.includes(b.key)) return
    a.after.push(b.key)
    b.before.push(a.key)
  }
  size = clipSize(size)
  for (const [index, project] of scene.teams.entries()) {
    const brief = briefs[project]
    const tasks = brief.people.slice(0, size).map(([zh, en, taskZh, taskEn], slot): Assignment => {
      const key = project + '/' + slot
      const task: Assignment = {
        key,
        team: index,
        slot,
        stage: phaseOf(project, slot),
        ticket: brief.prefix + '-' + round + '-' + String(slot + 1).padStart(2, '0'),
        name: [zh, en],
        title: [taskZh, taskEn],
        file: artifact(project, slot),
        portrait: (slot + Object.keys(briefs).indexOf(project) * 5) % 24,
        spans: [],
        before: [],
        after: [],
      }
      byKey.set(key, task)
      return task
    })
    const rows = [0, 1, 2, 3, 4]
      .map((stage) => tasks.filter((t) => t.stage === stage))
      .filter((row) => row.length)
    const author = tasks[1] ?? tasks[0]!
    const reviewer =
      tasks[21] ?? tasks[project === 'store-video' ? 5 : 4] ?? (tasks.length > 2 ? tasks.at(-1)! : tasks[0]!)
    const team: Team = {
      id: project,
      brief,
      index,
      rows,
      tasks,
      inputs: [],
      outputs: [],
      review: 0,
      approved: 0,
      reviewer,
      author,
    }
    teams.push(team)
    const incoming = scene.routes
      .filter((route) => route.to === index)
      .sort((a, b) => teams[a.from]!.approved - teams[b.from]!.approved)
    const warmup =
      id === 'parallel'
        ? [0, 1600, 3300][index]!
        : id === 'handoff'
          ? index * 2300
          : [0, 3300, 1700, 6400, 8700, 10100][index]!
    let clock = warmup
    if (index === 0) event(0, 'start', scene.objective, tasks[0]!.key)
    // Independent preparation is allowed before a delivery. A single worker
    // handles receipt first and must still perform the local task afterwards.
    const scheduleRoute = (route: Route, ready: number) => {
      const upstream = teams[route.from]!
      const from = upstream.tasks[Math.min(route.sender, size - 1)]!
      const target = tasks[Math.min(route.receiver, size - 1)]!
      const sent = upstream.approved
      const arrival = sent + 3000
      const manifest = batch.manifests[route.file]
      const expected = manifest.expected.length,
        records = manifest.received.length
      const replay = route.file === 'auth.ndj' && records > expected
      const rebuild = route.file === 'track.csv' && records < expected
      const fixer = rebuild ? upstream.tasks[Math.min(1, size - 1)]! : tasks[Math.min(1, size - 1)]!
      const issue: Text | null = replay
        ? ['一笔付款收到了两张回执', 'One payment was reported twice']
        : rebuild
          ? ['一个包裹缺少快递单号', 'One parcel is missing a tracking number']
          : null
      const correction: Text | null = replay
        ? ['去掉重复回执', 'Remove duplicate receipts']
        : rebuild
          ? ['补齐快递单号', 'Recover missing tracking ID']
          : null
      const intake = Math.max(arrival, ready)
      const repair = intake + 1350
      const resend = repair + (issue ? 4600 : 0)
      const verify = resend + (rebuild ? 3000 : 0)
      const accepted = verify + (issue ? 2350 : 0)
      const routePlan: Delivery = {
        ...route,
        sent,
        arrival,
        repair,
        resend,
        verify,
        accepted,
        expected,
        records,
        affectedOrder: manifest.affectedOrder,
        issue,
        correction,
        source: from.key,
        target: target.key,
        fixer: fixer.key,
      }
      routes.push(routePlan)
      upstream.outputs.push(routePlan)
      team.inputs.push(routePlan)
      connect(from, target)
      const file = route.file
      const topic = route.name
      target.spans.push({
        start: intake,
        end: repair,
        kind: 'receive',
        title: ['接收' + topic[0], 'Receive ' + topic[1].toLowerCase()],
        file,
      })
      event(
        sent,
        'handoff',
        [
          from.name[0] + ' 把' + topic[0] + '交给 ' + target.name[0],
          from.name[1] + ' sent ' + topic[1].toLowerCase() + ' to ' + target.name[1],
        ],
        from.key,
        file,
      )
      if (issue && correction) {
        fixer.spans.push({
          start: repair,
          end: resend,
          kind: 'repair',
          title: correction,
          reason: issue,
          file,
        })
        if (rebuild)
          fixer.spans.push({
            start: resend,
            end: verify,
            kind: 'retry',
            title: ['重新发送单号', 'Resend tracking list'],
            file,
          })
        target.spans.push({
          start: verify,
          end: accepted,
          kind: 'verify',
          title: ['复核' + topic[0], 'Recheck ' + topic[1].toLowerCase()],
          file,
        })
        event(
          repair,
          replay ? 'replay' : 'rebuild',
          [
            issue[0] + '，' + fixer.name[0] + ' 正在' + correction[0],
            issue[1] + '. ' + fixer.name[1] + ' is investigating.',
          ],
          fixer.key,
          file,
        )
        event(
          verify,
          'verify',
          [
            target.name[0] + ' 正在复核' + topic[0],
            target.name[1] + ' is rechecking ' + topic[1].toLowerCase(),
          ],
          target.key,
          file,
        )
      }
      event(
        accepted,
        'accepted',
        [target.name[0] + ' 已核对' + topic[0], target.name[1] + ' verified ' + topic[1].toLowerCase()],
        target.key,
        file,
      )
      return accepted
    }
    for (const [i, row] of rows.entries()) {
      if (i === Math.min(1, rows.length - 1) && incoming.length) {
        // Other sites can get ready while their upstream partners are working.
        // These are independent duties. They earn no receipt or shipping credit.
        const prep = preparations[project]!
        const until = teams[incoming[0]!.from]!.approved + 3000
        if (size > 1 && until - clock > 3400) {
          const window = until - clock
          for (let k = 0; k < prep.length && k < size - 1; k++) {
            const t = tasks[k + 1]!
            const start = clock + Math.floor((window * k) / (Math.min(prep.length, size - 1) + 1))
            const end = Math.min(until, start + Math.floor(window * 0.39))
            t.spans.push({ start, end, kind: 'prepare', title: prep[k]! })
          }
        }
        // Serialize intake so a one-person team cannot verify two files at once.
        for (const route of incoming) clock = scheduleRoute(route, clock)
        if (incoming.length > 1)
          event(
            clock,
            'join',
            project === 'pick-wave'
              ? [
                  '备货和付款已核对，可以打包 ' + batch.packed.toLocaleString('en-US') + ' 笔订单',
                  'Stock and payment matched for ' + batch.packed + ' parcels',
                ]
              : ['打包清单和快递单号已核对，可以通知买家', 'Parcels matched with tracking numbers'],
            row[0]!.key,
          )
      }
      let latest = clock
      for (const task of row) {
        for (const previous of rows[i - 1] ?? []) connect(previous, task)
        const start = clock + (task === row[0] ? 0 : rng.rangeInclusive(80, 680))
        const length = id === 'simple' ? 4600 : id === 'software' ? 4100 : id === 'rush' ? 2200 : 3300
        const end =
          start +
          (task.stage === 4 && project === 'pay-guard' ? 2500 : 0) +
          Math.round((length * rng.rangeInclusive(80, 155)) / 100)
        task.spans.push({ start, end, kind: task.stage === 4 ? 'check' : 'work', title: task.title })
        latest = Math.max(latest, end)
      }
      const owner = row[0]!
      if (id !== 'rush' || i > 0)
        event(
          clock,
          'progress',
          [owner.name[0] + ' 正在' + owner.title[0], owner.name[1] + ' · ' + owner.title[1]],
          owner.key,
        )
      clock = latest
    }
    team.review = clock
    const needsEvidence =
      size > 1 && ((round === 1 && id === 'software') || (round > 1 && rng.below(5) === 0))
    const reviewName: Text =
      size === 1
        ? ['自动验收', 'Automatic check']
        : project === 'order-service'
          ? ['代码审查', 'Code review']
          : ['核对交付结果', 'Check delivery']
    reviewer.spans.push({
      start: clock,
      end: clock + 2400,
      kind: 'review',
      title: reviewName,
      reason: brief.rule,
    })
    event(
      clock,
      'review',
      [
        reviewer.name[0] + ' · ' + reviewName[0] + '，' + brief.rule[0],
        reviewer.name[1] + ' · ' + reviewName[1] + ' · ' + brief.rule[1],
      ],
      reviewer.key,
    )
    clock += 2400
    if (needsEvidence) {
      author.spans.push({
        start: clock,
        end: clock + 4200,
        kind: 'changes',
        title: ['补充验收依据', 'Add evidence'],
        reason: brief.proof,
      })
      event(
        clock,
        'changes',
        [
          reviewer.name[0] + ' 请 ' + author.name[0] + ' ' + brief.proof[0],
          reviewer.name[1] + ' → ' + author.name[1] + ' · ' + brief.proof[1],
        ],
        author.key,
      )
      clock += 4200
      reviewer.spans.push({
        start: clock,
        end: clock + 2100,
        kind: 'recheck',
        title: ['再次审核', 'Recheck evidence'],
        reason: brief.proof,
      })
      event(
        clock,
        'review',
        [reviewer.name[0] + ' 正在复核补充材料', reviewer.name[1] + ' is rechecking the evidence'],
        reviewer.key,
      )
      clock += 2100
    }
    team.approved = clock
    event(clock, 'approved', [brief.title[0] + ' 已验收', brief.title[1] + ' approved'], reviewer.key)
  }
  for (const team of teams) {
    if (team.outputs.length > 1) {
      const [a, b] = team.outputs
      const name = briefs[team.id].title
      const left = briefs[teams[a!.to]!.id].title
      const right = briefs[teams[b!.to]!.id].title
      event(
        team.approved,
        'fork',
        [
          name[0] + ' 同时交给 ' + left[0] + ' 和 ' + right[0],
          name[1] + ' → ' + left[1] + ' and ' + right[1],
        ],
        a!.source,
      )
    }
  }
  const final = teams.reduce((prev, next) => (prev.approved > next.approved ? prev : next))
  const release = final.approved
  event(release, 'release', scene.outcome, final.reviewer.key)
  const priority = (e: Milestone) => (e.kind === 'progress' ? 0 : e.kind === 'approved' ? 1 : 2)
  events.sort((a, b) => a.time - b.time || priority(a) - priority(b))
  return { scene, size, round, batch, teams, routes, events, release, duration: release + 4800, byKey }
}
