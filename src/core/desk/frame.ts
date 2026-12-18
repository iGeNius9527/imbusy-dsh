import type { Lang, Text } from './catalog.ts'
import type { Assignment, Delivery, Milestone, Plan, Span, Team } from './plan.ts'

export type Status = 'ready' | 'wait' | 'blocked' | 'active' | 'review' | 'fix' | 'done'
export const statuses: Record<Status, Text> = {
  ready: ['待开始', 'Queued'],
  wait: ['等交接', 'Waiting'],
  blocked: ['受阻', 'Blocked'],
  active: ['进行中', 'Working'],
  review: ['核对中', 'In review'],
  fix: ['处理中', 'Fixing'],
  done: ['已完成', 'Done'],
}
export const lane: Record<Status, number> = {
  ready: 0,
  wait: 0,
  blocked: 0,
  active: 1,
  fix: 1,
  review: 2,
  done: 3,
}
const rank: Record<Status, number> = { fix: 0, blocked: 2, review: 1, active: 3, wait: 4, ready: 5, done: 6 }
export type Transit = 'pending' | 'sending' | 'received' | 'repair' | 'resend' | 'verify' | 'accepted'
export const transitText: Record<Transit, Text> = {
  pending: ['待发送', 'Pending'],
  sending: ['传送中', 'Sending'],
  received: ['已送达', 'Received'],
  repair: ['修复中', 'Repairing'],
  resend: ['补发中', 'Resending'],
  verify: ['复核中', 'Rechecking'],
  accepted: ['已核对', 'Verified'],
}
export interface TaskView extends Assignment {
  duty?: Span
  status: Status
  label: Text
  pc: number
  reason: Text
  up: string[]
  down: string[]
}
export interface TeamView extends Omit<Team, 'tasks' | 'rows' | 'inputs' | 'outputs'> {
  tasks: TaskView[]
  rows: TaskView[][]
  inputs: RouteView[]
  outputs: RouteView[]
  pc: number
  status: Status
  lead: TaskView
  done: number
}
export interface RouteView extends Delivery {
  state: Transit
  travel: number
  current: number | null
}
export interface Frame {
  plan: Plan
  time: number
  teams: TeamView[]
  byKey: Map<string, TaskView>
  routes: RouteView[]
  latest: Milestone
  active: TaskView
  released: boolean
  metrics: Array<{ name: Text; value: number | null; team: number }>
}

function percent(t: number, s: Span) {
  return Math.trunc(100 * Math.min(1, Math.max(0, (t - s.start) / (s.end - s.start))))
}

function readRoute(d: Delivery, time: number): RouteView {
  const state: Transit =
    time < d.sent
      ? 'pending'
      : time < d.arrival
        ? 'sending'
        : time < d.repair
          ? 'received'
          : time < d.resend
            ? 'repair'
            : time < d.verify
              ? 'resend'
              : time < d.accepted
                ? 'verify'
                : 'accepted'
  const travel =
    state === 'sending' ? (time - d.sent) / 3000 : state === 'resend' ? (time - d.resend) / 3000 : 0
  const current = time < d.arrival ? null : time >= d.verify ? d.expected : d.records
  return { ...d, state, travel, current }
}

function projectTeam(
  plan: Plan,
  team: Team,
  time: number,
  routes: RouteView[],
  byKey: Map<string, TaskView>,
): TeamView {
  const inputs = routes.filter((d) => d.to === team.index)
  const outputs = routes.filter((d) => d.from === team.index)
  const open = inputs.filter((d) => time < d.accepted)
  const fault = open.find((d) => time >= d.repair)
  const development = plan.work?.development
  const bug =
    !plan.work &&
    team.id === 'order-service' &&
    team.tasks[1]?.spans.find((s) => s.kind === 'work' && s.start <= time && s.end > time)
  const reviewSpan = team.author.spans.find((s) => s.kind === 'changes' && s.start <= time && s.end > time)
  const tasks = team.tasks.map((t): TaskView => {
    const duty = t.spans.find((s) => time >= s.start && time < s.end)
    const own = t.spans.find((s) => s.kind === 'work' || s.kind === 'check')!
    let status: Status = time >= own.end ? 'done' : 'ready'
    let reason: Text = ['等待排期', 'In the queue']
    let up = t.before
    let down = t.after
    if (duty) {
      status =
        duty.kind === 'changes' || duty.kind === 'repair' || duty.kind === 'retry'
          ? 'fix'
          : duty.kind === 'work' || duty.kind === 'prepare'
            ? 'active'
            : 'review'
      reason = duty.reason ?? duty.title
      if (bug && duty === bug) {
        status = 'fix'
        reason = ['快速连点会生成两笔订单', 'A double click creates two orders']
      }
      if (!development && duty.kind === 'changes') down = [team.reviewer.key]
      if (!development && duty.kind === 'recheck') up = [team.author.key]
      const link = routes.find((d) => d.file === duty.file)
      if (link) {
        up = [duty.kind === 'verify' ? link.fixer : link.source].filter((k) => k !== t.key)
        if (duty.kind === 'repair' || duty.kind === 'retry') down = [link.target].filter((k) => k !== t.key)
      }
    } else if (bug && t.stage >= 2) {
      status = 'blocked'
      reason = [
        '等 ' + team.author.name[0] + ' 修复重复下单',
        'Waiting for ' + team.author.name[1] + ' to fix duplicate orders',
      ]
      up = [team.author.key, ...up]
    } else if (
      development &&
      time >= development.test &&
      time < development.passed &&
      t.before.includes(team.author.key)
    ) {
      const failed = time >= development.failed && time < development.retry
      status = failed ? 'blocked' : 'wait'
      const name = team.author.name
      reason = failed
        ? ['等 ' + name[0] + ' 修复重复写入', 'Waiting for ' + name[1] + ' to fix duplicate rows']
        : ['等 ' + name[0] + ' 的导入测试通过', 'Waiting for ' + name[1] + '’s check']
      up = [team.author.key, ...up]
    } else if (!development && reviewSpan && t === team.reviewer) {
      status = 'blocked'
      reason = [
        '等 ' + team.author.name[0] + ' 补充依据',
        'Waiting for ' + team.author.name[1] + ' to add evidence',
      ]
      up = [team.author.key]
    } else if (status === 'done') {
      reason = own.title
    } else if (open.length && (t.stage === 1 || team.tasks.length === 1 || t.key === fault?.target)) {
      status = fault ? 'blocked' : 'wait'
      const pending = fault ?? open[0]!
      const verifying = fault?.state === 'verify'
      const source = plan.byKey.get(verifying ? pending.target : fault ? pending.fixer : pending.source)!
      reason = verifying
        ? [
            '等 ' + source.name[0] + ' 复核' + pending.name[0],
            'Waiting for ' + source.name[1] + ' to verify ' + pending.name[1].toLowerCase(),
          ]
        : fault
          ? [
              '等 ' + source.name[0] + ' 修复' + pending.name[0],
              'Waiting for ' + source.name[1] + ' to fix ' + pending.name[1].toLowerCase(),
            ]
          : [
              '等' + plan.teams[pending.from]!.brief.title[0] + '交付' + pending.name[0],
              'Waiting for ' + pending.name[1].toLowerCase(),
            ]
      up = [source.key, ...up].filter((k) => k !== t.key)
    } else {
      const pending = t.before
        .map((k) => plan.byKey.get(k)!)
        .find(
          (s) =>
            s.team === t.team &&
            s.spans.some((w) => (w.kind === 'work' || w.kind === 'check') && w.end > time),
        )
      if (pending) {
        reason = [
          '等 ' + pending.name[0] + ' ' + pending.title[0],
          'After ' + pending.name[1] + ' · ' + pending.title[1],
        ]
        up = [pending.key, ...up]
      }
    }
    const task = {
      ...t,
      duty,
      status,
      reason,
      label: duty?.title ?? t.title,
      pc: percent(time, duty ?? own),
      up: [...new Set(up)],
      down: [...new Set(down)],
    }
    byKey.set(t.key, task)
    return task
  })
  const rows = team.rows.map((row) => row.map((t) => byKey.get(t.key)!))
  const lead = tasks.reduce((a, b) => (rank[a.status] <= rank[b.status] ? a : b))
  const done = tasks.filter((t) => t.status === 'done').length
  let credits = inputs.length - open.length
  for (const t of tasks) {
    const own = t.spans.find((s) => s.kind === 'work' || s.kind === 'check')!
    credits += percent(time, own) / 100
  }
  if (time >= team.approved) credits++
  const correcting = outputs.some(
    (d) => d.state === 'resend' || (d.state === 'repair' && plan.byKey.get(d.fixer)?.team === team.index),
  )
  const pc = Math.min(correcting ? 99 : 100, Math.floor((credits * 100) / (tasks.length + inputs.length + 1)))
  const status = tasks.some((t) => t.status === 'fix')
    ? 'fix'
    : tasks.some((t) => t.status === 'review')
      ? 'review'
      : fault
        ? 'blocked'
        : tasks.some((t) => t.status === 'active')
          ? 'active'
          : time >= team.approved
            ? 'done'
            : open.length
              ? 'wait'
              : 'ready'
  return { ...team, rows, inputs, outputs, tasks, done, lead, pc, status }
}

export function frameAt(plan: Plan, time: number): Frame {
  time = Math.min(plan.duration, Math.max(0, Math.round(time)))
  const routes = plan.routes.map((d) => readRoute(d, time))
  const byKey = new Map<string, TaskView>()
  const teams = plan.teams.map((t) => projectTeam(plan, t, time, routes, byKey))
  const latest = plan.events.findLast((e) => e.time <= time)!
  const released = time >= plan.release
  const recent = byKey.get(latest.key)!
  const leads = teams.map((t) => t.lead)
  const receiving = routes.find((r) => r.state === 'sending' || r.state === 'resend')
  const active =
    leads.find((t) => t.status === 'fix') ??
    (recent.duty || released
      ? recent
      : ((receiving ? teams[receiving.to]?.lead : undefined) ??
        leads.find((t) => t.duty?.kind === 'work') ??
        leads.find((t) => t.duty) ??
        recent))
  const metrics: Frame['metrics'] = []
  if (plan.scene.id === 'rush' && plan.batch) {
    const { total, reserved, paid, packed } = plan.batch
    const verified = (file: string) => routes.some((r) => r.file === file && r.state === 'accepted')
    metrics.push(
      { name: ['订单', 'Orders'], value: total, team: 0 },
      { name: ['已备货', 'Reserved'], value: verified('holds.csv') ? reserved : null, team: 1 },
      { name: ['已付款', 'Paid'], value: verified('auth.ndj') ? paid : null, team: 2 },
      { name: ['已打包', 'Packed'], value: time >= teams[3]!.approved ? packed : null, team: 3 },
      { name: ['已揽件', 'Collected'], value: verified('track.csv') ? packed : null, team: 4 },
      { name: ['已通知', 'Notified'], value: released ? packed : null, team: 5 },
    )
  }
  return { plan, time, teams, byKey, routes, latest, active, released, metrics }
}

export type Filter = 'all' | 'open' | 'attention' | 'review' | 'done'
export function matches(task: TaskView, filter: Filter) {
  switch (filter) {
    case 'attention':
      return task.status === 'blocked' || task.status === 'fix'
    case 'review':
      return task.status === 'review'
    case 'open':
      return task.status !== 'done'
    case 'done':
      return task.status === 'done'
    default:
      return true
  }
}
export function search(frame: Frame, query: string, lang: Lang) {
  const keywords = query.toLowerCase().trim().split(/\s+/)
  return [...frame.byKey.values()]
    .filter((t) => {
      const brief = frame.teams[t.team]!.brief
      const related = frame.routes.filter(
        (r) => r.source === t.key || r.target === t.key || r.fixer === t.key,
      )
      const haystack = [
        t.ticket,
        t.file,
        ...(t.output ?? []),
        ...t.name,
        ...t.title,
        ...t.label,
        ...brief.title,
        ...brief.company,
        ...t.reason,
        statuses[t.status][lang],
        ...related.flatMap((d) => [d.file, ...d.name]),
      ]
        .join(' ')
        .toLowerCase()
      return keywords.every((word) => haystack.includes(word))
    })
    .sort((a, b) => rank[a.status] - rank[b.status])
}
