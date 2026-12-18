import { Fragment, useState } from 'react'
import { checkAt, type Development } from '../../core/desk/development-plan.ts'
import { softwareTask } from '../../core/desk/development.ts'
import { kinds, projects } from '../../core/desk/samples.ts'
import { Icon, Avatar, useDesk, PaneButton, Tool, formatTime } from './parts.tsx'
import { art } from './art.ts'
import { highlightCode } from './syntax.tsx'

type Props = { run: Development }

export function BuildSteps({ run }: Props) {
  const { f, send, tr, l } = useDesk()
  const steps = [
    { time: 0, label: tr('开发', 'Build') },
    { time: run.failed, label: tr('修复', 'Fix') },
    { time: run.retry, label: tr('复测', 'Retry') },
    { time: run.passed, label: tr('交接', 'Handoff') },
    { time: f.plan.release, label: tr('验收', 'Accept') },
  ]
  const current = steps.findLastIndex((s) => s.time <= f.time)
  return (
    <div className="id-build-strip" data-check={checkAt(run, f.time)}>
      <span>
        <Icon name="branch" size={16} />
        {kinds[run.intent].label[l]}
        <code>{kinds[run.intent].branch}</code>
        <small>{tr('示例分支', 'Sample branch')}</small>
      </span>
      <div className="id-steps" role="group" aria-label={tr('回看开发进度', 'Review development')}>
        {steps.map(({ time, label }, i) => (
          <Fragment key={time}>
            {i > 0 && <i aria-hidden="true" />}
            <button
              title={formatTime(time) + ' · ' + label}
              data-jump={i}
              aria-current={current === i ? 'step' : undefined}
              data-finished={i < current || f.released}
              onClick={() => {
                send({ type: 'seek', time })
                send({ type: 'follow' })
              }}
            >
              <i>
                {i < current || f.released ? (
                  <Icon name="check" size={11} />
                ) : i === 1 && current === i ? (
                  '!'
                ) : null}
              </i>
              {label}
            </button>
          </Fragment>
        ))}
      </div>
    </div>
  )
}

// The example is always tied to the selected task. The smoke test belongs to
// the whole team, so it remains identical when comparing two example files.
export function FileExample({ run }: Props) {
  const { t, tr, l } = useDesk()
  const { patch } = softwareTask(run, t.slot)
  const [version, select] = useState<'diff' | 'before' | 'after'>('diff')
  const added = patch.lines.filter((line) => line.startsWith('+')).length
  const removed = patch.lines.filter((line) => line.startsWith('-')).length
  const compare = removed > 0 && added > 0
  const view = compare ? version : 'diff'
  const lines = patch.lines.filter(
    (line) => view === 'diff' || !line.startsWith(view === 'before' ? '+' : '-'),
  )
  return (
    <div className="id-patch" data-file={patch.file}>
      <div className="id-patch-meta">
        <Icon name="file" size={15} />
        <span title={patch.file}>{patch.file}</span>
        {(added > 0 || removed > 0) && (
          <small className="id-patch-stat" aria-hidden="true">
            {added > 0 && <em data-stat="add">+{added}</em>}
            {removed > 0 && <em data-stat="del">−{removed}</em>}
          </small>
        )}
        <small>{patch.language}</small>
        {compare && (
          <div
            className="id-versions"
            role="group"
            aria-label={tr('切换示例版本', 'Compare example versions')}
          >
            {(
              [
                ['before', tr('原稿', 'Before')],
                ['diff', tr('对比', 'Diff')],
                ['after', tr('结果', 'After')],
              ] as const
            ).map(([id, label]) => (
              <button key={id} aria-pressed={view === id} data-version={id} onClick={() => select(id)}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="id-patch-code" data-version={view}>
        {lines.map((line, index) => {
          const kind = /^[+-]/.test(line) ? line[0]! : ''
          const raw = line.slice(kind.length)
          return (
            <div key={index} data-op={view === 'diff' ? kind : ''}>
              <span aria-hidden="true">{index + 1}</span>
              <b>{view === 'diff' ? kind : ''}</b>
              <code>{highlightCode(raw, patch.language)}</code>
            </div>
          )
        })}
      </div>
      <div className="id-patch-user">
        <Avatar task={t} size={22} />
        <span>
          {t.name[l]} · {t.label[l]}
        </span>
        <small>{tr('示例文件', 'Example file')}</small>
      </div>
    </div>
  )
}

export function CheckResult({ run }: Props) {
  const { f, tr, team, l, inspect } = useDesk()
  const state = checkAt(run, f.time)
  const author = f.byKey.get(team.author.key)!
  const status = {
    queued: tr('待运行', 'Queued'),
    running: tr('测试中', 'Testing'),
    failed: tr('测试未通过', 'Failed'),
    retry: tr('复测中', 'Retesting'),
    passed: tr('复测通过', 'Passed'),
  }
  const tests = [
    {
      label: tr('首次测试', 'First test'),
      pending: run.test,
      end: run.failed,
      reason: tr('重试多写 1 行', '1 duplicate row'),
    },
    {
      label: tr('修复后重试', 'After fix'),
      pending: run.retry,
      end: run.passed,
      reason: tr('新增 0 行', '0 new rows'),
    },
  ]
  return (
    <div className="id-build-results" data-check={state}>
      <div>
        <Icon name="checkBox" size={17} />
        <b>{tr('模拟导入测试', 'Import test · simulated')}</b>
        <span className="id-spacer" />
        <strong>{status[state]}</strong>
      </div>
      <code>{projects[run.stack].check}</code>
      <section>
        {tests.map(({ label, pending, end, reason }, index) => {
          const done = f.time >= end
          const live = !done && f.time >= pending
          return (
            <div key={end} data-result={done ? (index ? 'pass' : 'fail') : live ? 'running' : 'queued'}>
              <Icon name={done ? (index ? 'check' : 'alert') : live ? 'activity' : 'clock'} size={15} />
              <span>{label}</span>
              <b>{done ? reason : live ? tr('检查中', 'Checking') : tr('待运行', 'Queued')}</b>
            </div>
          )
        })}
      </section>
      <button onClick={() => inspect(author.key)}>
        <Avatar task={author} size={24} />
        <span>
          {author.name[l]} ·{' '}
          {state === 'failed' ? tr('检查行标识，跳过已有记录', 'Skip rows already saved') : author.title[l]}
        </span>
        <Icon name="right" size={15} />
      </button>
    </div>
  )
}

export function DevelopmentOverview({ run }: Props) {
  const { team, t, tr, inspect, l, open } = useDesk()
  const project = projects[run.stack]
  return (
    <section className="id-world id-work-world id-dev-world">
      <div className="id-section-head">
        <h3>
          <Icon name="code" size={19} />
          {tr('代码与测试', 'Code & tests')}
        </h3>
        <div className="id-spacer" />
        <Tool icon="edit" title={tr('编辑方案', 'Edit plan')} onClick={() => open('setup')}>
          {tr('编辑', 'Edit')}
        </Tool>
        <PaneButton view="world" />
      </div>
      <div className="id-dev-content">
        <div className="id-dev-project">
          <img src={art[team.id]} alt="" />
          <div>
            <b>{project.alias}</b>
            <span>
              <Icon name="branch" size={14} />
              {kinds[run.intent].branch} · {tr('模拟分支', 'Sample branch')}
            </span>
          </div>
          <span className="id-spacer" />
          <Tool icon="open" title={tr('查看任务详情', 'Open task details')} onClick={() => inspect(t.key)}>
            {tr('详情', 'Details')}
          </Tool>
        </div>
        <BuildSteps run={run} />
        <FileExample key={t.key} run={run} />
        <CheckResult run={run} />
        <p>
          <Icon name="lock" size={13} />
          {tr('演示仅使用示例文件，不执行命令。', 'Example files only. No commands run.')}
        </p>
      </div>
    </section>
  )
}
