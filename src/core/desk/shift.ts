import { planDevelopment } from './development-plan.ts'
import { briefs, type Text } from './catalog.ts'
import type { Assignment, LocalWork, Milestone, Team, WorkPlan } from './plan.ts'
import { localized, stageFor, taskTitle, validateWork, workArt, type WorkSpec } from './work.ts'
import { workflows } from './workflows.ts'
import { FastRng, mix32 } from '../rng.ts'

export function planShift(input: WorkSpec, round = 1): WorkPlan {
  const spec = validateWork(input)
  if (spec.software) return planDevelopment(spec, spec.software, round)
  const flow = workflows[spec.profile]
  const id = workArt[spec.profile]
  const title = localized(spec.title, flow.name)
  const unit = localized(spec.unit, flow.unit)
  const category: Text = ['我的工作', 'My work']
  const size = spec.tasks.length
  const events: Milestone[] = []
  const rng = new FastRng(mix32(42, round, size))
  const tasks = spec.tasks.map((_, slot): Assignment => {
    const stage = stageFor(slot, size)
    const [zh, en] = briefs['store-video'].people[slot]!
    return {
      key: 'work/' + slot,
      team: 0,
      slot,
      stage,
      ticket: 'B' + round + '-' + String(slot + 1).padStart(2, '0'),
      name: [zh, en],
      title: taskTitle(spec, slot),
      portrait: slot,
      output: flow.steps[stage]!.output,
      file: '',
      spans: [],
      before: [],
      after: [],
    }
  })
  const rows = [0, 1, 2, 3, 4].map((i) => tasks.filter((t) => t.stage === i)).filter((row) => row.length)
  const byKey = new Map(tasks.map((t) => [t.key, t]))
  const logger = rows[rows.length >= 3 ? 1 : 0]![0]!
  const checker = rows[rows.length >= 3 ? 2 : rows.length - 1]![0]!
  const reviewer = tasks.at(-1)!
  const author = logger
  events.push({ time: 0, kind: 'start', text: flow.goal, key: tasks[0]!.key })
  let clock = 0
  for (const [i, row] of rows.entries()) {
    const gate = row[0]!
    const target = gate === checker ? 25000 : gate === logger ? 23000 : i === 3 ? 12000 : 7000
    const length = round === 1 ? target : Math.round((target * rng.rangeInclusive(75, 128)) / 100)
    let endOfRow = clock
    for (const task of row) {
      // Stage boundaries are barriers. All predecessors must finish before the
      // first member of the next group can start. Keep the pasted list order.
      for (const prev of rows[i - 1] ?? []) {
        prev.after.push(task.key)
        task.before.push(prev.key)
      }
      const start = clock + (task === gate ? 0 : rng.rangeInclusive(120, 750))
      const end = start + (task === gate ? length : Math.round((length * rng.rangeInclusive(67, 115)) / 100))
      const step = flow.steps[task.stage]!
      task.spans.push({
        start,
        end,
        title: task.title,
        kind: task === checker || i === 4 ? 'check' : 'work',
        reason: spec.tasks[task.slot] ? undefined : step.detail,
      })
      endOfRow = Math.max(endOfRow, end)
    }
    if (i > 0)
      events.push({
        time: clock,
        kind: 'progress',
        key: gate.key,
        text: [
          gate.name[0] + ' 接手' + gate.title[0] + (row.length > 1 ? '，' + row.length + ' 人并行' : ''),
          gate.name[1] + ' · ' + gate.title[1] + (row.length > 1 ? ' · ' + row.length + ' in parallel' : ''),
        ],
      })
    clock = endOfRow
  }
  const review = clock
  reviewer.spans.push({
    start: clock,
    end: clock + 3250,
    title: ['核验本批交付', 'Check the handoff'],
    kind: 'review',
    reason: flow.rule,
  })
  events.push({ time: clock, kind: 'review', text: flow.rule, key: reviewer.key })
  clock += 3250
  if (size > 1 && round % 3 !== 0) {
    author.spans.push({
      start: clock,
      end: clock + 6400,
      title: flow.fix,
      kind: 'changes',
      reason: flow.issue,
    })
    events.push({
      time: clock,
      kind: 'changes',
      text: [flow.issue[0] + '，' + author.name[0] + ' 正在处理', flow.issue[1] + ' · ' + author.name[1]],
      key: author.key,
    })
    clock += 6400
    reviewer.spans.push({
      start: clock,
      end: clock + 3600,
      title: ['复核补充记录', 'Recheck records'],
      kind: 'recheck',
      reason: flow.proof,
    })
    events.push({ time: clock, kind: 'review', text: flow.proof, key: reviewer.key })
    clock += 3600
  }
  const outcome: Text = [title[0] + ' 已验收，本批交接完成', title[1] + ' · Approved and handed off']
  events.push({ time: clock, kind: 'release', text: outcome, key: reviewer.key })
  const team: Team = {
    id,
    index: 0,
    brief: { title, company: category, goal: flow.goal, rule: flow.rule, proof: flow.proof },
    tasks,
    rows,
    inputs: [],
    outputs: [],
    author,
    reviewer,
    review,
    approved: clock,
  }
  return {
    work: { spec, unit, owners: [logger, checker] },
    scene: { id: 'work', category, title, size, objective: flow.goal, outcome, routes: [], teams: [id] },
    size,
    round,
    byKey,
    teams: [team],
    events,
    routes: [],
    release: clock,
    duration: clock + 5500,
  }
}

export interface Reading {
  time: number
  total: number
  logPct: number
  checkPct: number
  logged: number
  checked: number
  pending: number
  untouched: number
}
// Only the original duty earns credit. Its high-water mark remains at 100
// during rechecks, even when the person's current activity has just begun.
function progress(owner: Assignment, time: number) {
  const duty = owner.spans[0]!
  return Math.max(0, Math.min(100, Math.floor((100 * (time - duty.start)) / (duty.end - duty.start))))
}
export function readShift(work: LocalWork, time: number): Reading {
  const [logger, checker] = work.owners
  const total = work.spec.volume
  const logPct = progress(logger, time)
  const checkPct = Math.min(logPct, progress(checker, time))
  const logged = Math.floor((total * logPct) / 100)
  const checked = Math.floor((total * checkPct) / 100)
  return {
    time,
    total,
    logPct,
    checkPct,
    logged,
    checked,
    pending: logged - checked,
    untouched: total - logged,
  }
}
export function readings(work: LocalWork, time: number): Reading[] {
  const last = Math.floor(time / 1000)
  const history: Reading[] = []
  for (let sec = Math.max(0, last - 89); sec < last; sec++) history.push(readShift(work, sec * 1000 + 990))
  history.push(readShift(work, time))
  return history
}
