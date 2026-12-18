import { briefs, phaseOf, type Text } from './catalog.ts'
import { developmentBrief, softwareTask, type Software } from './development.ts'
import type { Assignment, Milestone, Team, WorkPlan } from './plan.ts'
import { localized, type WorkSpec } from './work.ts'
import { workflows } from './workflows.ts'

export interface Development extends Software {
  test: number
  failed: number
  retry: number
  passed: number
}
export function checkAt(run: Development, time: number) {
  if (time < run.test) return 'queued'
  if (time < run.failed) return 'running'
  if (time < run.retry) return 'failed'
  if (time < run.passed) return 'retry'
  return 'passed'
}

// The initial smoke test gates the API handoff. Only consumers of that change
// wait during the fix. Whole-project acceptance happens later, after QA.
export function planDevelopment(spec: WorkSpec, choice: Software, round: number): WorkPlan {
  const id = 'order-service'
  const standard = developmentBrief(choice)
  const flow = workflows.software
  const title = localized(spec.title, standard.name)
  const category = flow.name
  const size = spec.tasks.length
  const tasks = spec.tasks.map((text, slot): Assignment => {
    const job = softwareTask(choice, slot)
    const [zh, en] = briefs[id].people[slot]!
    return {
      key: 'work/' + slot,
      ticket: 'DEV-' + round + '-' + String(slot + 1).padStart(2, '0'),
      team: 0,
      slot,
      stage: phaseOf(id, slot),
      name: [zh, en],
      title: localized(text, job.title),
      portrait: slot,
      output: job.output,
      file: job.patch.file,
      spans: [],
      before: [],
      after: [],
    }
  })
  const rows = [0, 1, 2, 3, 4]
    .map((stage) => tasks.filter((t) => t.stage === stage))
    .filter((row) => row.length)
  const author = tasks[1] ?? tasks[0]!
  const reviewer = tasks[4] ?? tasks.at(-1)!
  const events: Milestone[] = [{ time: 0, kind: 'start', text: standard.goal, key: tasks[0]!.key }]
  let time = 0
  const run: Development = { ...choice, test: 0, failed: 0, retry: 0, passed: 0 }
  for (const [i, row] of rows.entries()) {
    const lead = row[0]!
    if (i > 0) {
      const handoff = run.passed === time
      events.push({
        time,
        key: lead.key,
        kind: handoff ? 'handoff' : 'progress',
        text: handoff
          ? [
              '复测通过，' + author.name[0] + ' 交给 ' + lead.name[0] + ' ' + lead.title[0],
              'Retry passed. ' + author.name[1] + ' → ' + lead.name[1] + ' · ' + lead.title[1],
            ]
          : [lead.name[0] + ' 正在' + lead.title[0], lead.name[1] + ' · ' + lead.title[1]],
      })
    }
    let end = time
    for (const [offset, task] of row.entries()) {
      for (const prior of rows[i - 1] ?? []) {
        prior.after.push(task.key)
        task.before.push(prior.key)
      }
      const start = time + offset * 180
      const duration = [4100, 6400, 5400, 4900, 5100][task.stage]! - Math.min(offset, 6) * 430
      task.spans.push({
        start,
        end: start + duration,
        kind: task.stage === 4 ? 'check' : 'work',
        title: task.title,
        reason: spec.tasks[task.slot] ? undefined : softwareTask(choice, task.slot).detail,
      })
      end = Math.max(end, start + duration)
    }
    time = end
    if (!row.includes(author)) continue
    run.test = time
    run.failed = time + 2650
    run.retry = run.failed + 7400
    run.passed = run.retry + 3700
    const test: Text = ['模拟导入测试', 'Simulate import test']
    const retry: Text = ['重新导入同一份样表', 'Retry the same sample']
    author.spans.push(
      { kind: 'review', start: run.test, end: run.failed, title: test, reason: flow.rule },
      {
        kind: 'changes',
        start: run.failed,
        end: run.retry,
        title: ['修复重复写入', 'Fix duplicate writes'],
        reason: flow.fix,
      },
      { kind: 'recheck', start: run.retry, end: run.passed, title: retry, reason: flow.rule },
    )
    events.push(
      { time: run.test, kind: 'review', key: author.key, text: test },
      {
        time: run.failed,
        kind: 'changes',
        key: author.key,
        text: [
          flow.issue[0] + '，' + author.name[0] + ' 正在修复',
          flow.issue[1] + '. ' + author.name[1] + ' is fixing it.',
        ],
      },
      {
        time: run.retry,
        kind: 'verify',
        key: author.key,
        text: [
          author.name[0] + ' 正在复测，预期新增 0 行',
          author.name[1] + ' is retesting. Expecting 0 new rows.',
        ],
      },
    )
    time = run.passed
  }
  const review = time
  reviewer.spans.push({
    kind: 'review',
    start: time,
    end: time + 4350,
    title: ['审查交付结果', 'Review changes'],
    reason: standard.proof,
  })
  events.push({
    time,
    kind: 'review',
    key: reviewer.key,
    text: [
      reviewer.name[0] + ' 审查交付结果，' + standard.proof[0],
      reviewer.name[1] + ' · ' + standard.proof[1],
    ],
  })
  time += 4350
  const outcome: Text = ['验收通过，' + standard.rule[0], 'Approved · ' + standard.rule[1]]
  events.push({ time, kind: 'release', key: reviewer.key, text: outcome })
  const team: Team = {
    id,
    index: 0,
    brief: { title, company: category, goal: standard.goal, proof: standard.proof, rule: standard.rule },
    tasks,
    rows,
    inputs: [],
    outputs: [],
    author,
    reviewer,
    review,
    approved: time,
  }
  return {
    work: { spec, development: run, unit: flow.unit, owners: [author, reviewer] },
    scene: { id: 'work', category, title, size, objective: standard.goal, outcome, routes: [], teams: [id] },
    size,
    round,
    byKey: new Map(tasks.map((t) => [t.key, t])),
    teams: [team],
    events,
    routes: [],
    release: time,
    duration: time + 6000,
  }
}
