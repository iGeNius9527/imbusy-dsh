import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { readings, type Reading } from '../../core/desk/shift.ts'
import type { LocalWork } from '../../core/desk/plan.ts'
import { workflows } from '../../core/desk/workflows.ts'
import { art } from './art.ts'
import { Avatar, formatTime, Icon, num, PaneButton, StatusMark, Tool, useDesk } from './parts.tsx'

const preciseTime = (ms: number) =>
  formatTime(ms) + '.' + String(Math.floor((ms % 1000) / 10)).padStart(2, '0')
const series = ['logged', 'checked'] as const

function Trace({
  points,
  index,
  mini = false,
  move,
  select,
}: {
  points: Reading[]
  index: number
  mini?: boolean
  move?: (index: number | null) => void
  select?: (index: number) => void
}) {
  const uid = 'shift-' + useId().replace(/[^a-zA-Z0-9-]/g, '')
  const current = points[index]!
  const start = points[0]!.time
  const end = Math.max(points.at(-1)!.time, start + 1000)
  const x = (p: Reading) => (100 * (p.time - start)) / (end - start)
  const y = (n: number) => 100 - (100 * n) / current.total
  function pointer(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const at = start + ((end - start) * (e.clientX - box.left)) / box.width
    return points.reduce(
      (winner, point, i) => (Math.abs(point.time - at) < Math.abs(points[winner]!.time - at) ? i : winner),
      0,
    )
  }
  const steps = current.total >= 4 ? 4 : current.total
  const labels = Array.from({ length: steps + 1 }, (_, i) => Math.round((current.total * i) / steps))
  return (
    <div className={'id-trace' + (mini ? ' is-mini' : '')}>
      <div
        className="id-plot"
        onPointerMove={(e) => move?.(pointer(e))}
        onPointerLeave={() => move?.(null)}
        onPointerDown={(e) => {
          if (!select || e.button !== 0) return
          e.currentTarget.setPointerCapture?.(e.pointerId)
          select(pointer(e))
        }}
      >
        {!mini &&
          labels.map((n) => (
            <div key={n} className="id-axis" style={{ top: y(n) + '%' }}>
              <span>{num(n)}</span>
            </div>
          ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {series.map((key) => {
            const path = points
              .map((p, i) => (i ? 'L' : 'M') + x(p).toFixed(3) + ' ' + y(p[key]).toFixed(3))
              .join(' ')
            const name = uid + key
            return (
              <g key={key} data-line={key}>
                <defs>
                  <linearGradient id={name} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity=".15" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity=".012" />
                  </linearGradient>
                </defs>
                <path fill={'url(#' + name + ')'} d={path + ' L' + x(points.at(-1)!) + ' 100 H0 Z'} />
                <path
                  d={path}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={mini ? 1.7 : 2.5}
                  vectorEffect="non-scaling-stroke"
                  stroke="currentColor"
                />
              </g>
            )
          })}
        </svg>
        {!mini && (
          <>
            <div className="id-hair" style={{ left: x(current) + '%' }} />
            {series.map((key) => (
              <i key={key} data-line={key} style={{ top: y(current[key]) + '%', left: x(current) + '%' }} />
            ))}
            <div className="id-x-axis">
              {(end - start < 5000 ? [0, 4] : [0, 1, 2, 3, 4]).map((t) => (
                <span key={t}>{formatTime(start + ((end - start) * t) / 4)}</span>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Totals({ point, work }: { point: Reading; work: LocalWork }) {
  const { tr, l } = useDesk()
  return (
    <div className="id-batch-stats">
      <div>
        <span title={tr('本批', 'Batch') + ' · ' + work.unit[l]}>
          {tr('本批', 'Batch')} · {work.unit[l]}
        </span>
        <strong>{num(point.total)}</strong>
      </div>
      <div data-line="logged">
        <span>
          <i />
          {tr('已登记', 'Logged')}
        </span>
        <strong>{num(point.logged)}</strong>
      </div>
      <div data-line="checked">
        <span>
          <i />
          {tr('已核对', 'Checked')}
        </span>
        <strong>{num(point.checked)}</strong>
      </div>
      <div>
        <span>{tr('待复核', 'Pending')}</span>
        <strong>{num(point.pending)}</strong>
      </div>
    </div>
  )
}

export function BatchStrip({ work }: { work: LocalWork }) {
  const { f, tr, open } = useDesk()
  const points = readings(work, f.time)
  return (
    <button
      className="id-batch-strip"
      title={tr('回看进度 (Enter)', 'Inspect batch (Enter)')}
      onClick={() => open('readings')}
    >
      <Trace points={points} index={points.length - 1} mini />
      <Totals point={points.at(-1)!} work={work} />
      <span className="id-batch-review">
        {tr('回看进度', 'Inspect')}
        <Icon name="right" size={14} />
      </span>
    </button>
  )
}

function Owners({ point, work, detail = false }: { point: Reading; work: LocalWork; detail?: boolean }) {
  const { f, l, tr, send, open } = useDesk()
  return (
    <div className="id-owners">
      {work.owners.map((owner, i) => {
        const item = f.byKey.get(owner.key)!
        const rate = i ? point.checkPct : point.logPct
        return (
          <button
            key={i}
            data-line={series[i]}
            onClick={() => {
              send({ type: 'choose', key: item.key })
              if (detail) open('report')
            }}
          >
            <Avatar task={item} size={33} />
            <span>
              <b>
                {owner.name[l]} <em>{i ? tr('核对', 'Check') : tr('登记', 'Log')}</em>
              </b>
              <small title={owner.title[l]}>{owner.title[l]}</small>
            </span>
            <strong>
              {detail ? num(point.total) + ' × ' : ''}
              {rate}%{detail ? ' → ' + num(i ? point.checked : point.logged) : ''}
            </strong>
            <Icon name="right" size={14} />
          </button>
        )
      })}
    </div>
  )
}
function Balance({ point }: { point: Reading }) {
  const { tr } = useDesk()
  return (
    <div className="id-balance">
      <div>
        {[point.checked, point.pending, point.untouched].map((n, i) => (
          <i key={i} style={{ width: (100 * n) / point.total + '%' }} />
        ))}
      </div>
      <p>
        <span>
          {tr('已核对', 'Checked')} <b>{num(point.checked)}</b>
        </span>
        <span>
          {tr('待复核', 'Pending')} <b>{num(point.pending)}</b>
        </span>
        <span>
          {tr('未开始', 'Untouched')} <b>{num(point.untouched)}</b>
        </span>
      </p>
    </div>
  )
}

export function WorkOverview({ work }: { work: LocalWork }) {
  const { l, tr, team, f, open } = useDesk()
  const [hover, pointTo] = useState<number | null>(null)
  const points = readings(work, f.time)
  const index = Math.min(hover ?? points.length - 1, points.length - 1)
  const point = points[index]!
  const flow = workflows[work.spec.profile]
  return (
    <section className="id-world id-work-world">
      <div className="id-section-head">
        <h3>
          <Icon name="chart" />
          {tr('批量进度', 'Batch progress')}
        </h3>
        <div className="id-spacer" />
        <Tool
          icon="replay"
          title={tr('回看进度 (Enter)', 'Inspect batch (Enter)')}
          onClick={() => open('readings')}
        >
          {tr('回看进度', 'Inspect')}
        </Tool>
        <PaneButton view="world" />
      </div>
      <div className="id-shift">
        <div className="id-work-title">
          <img src={art[team.id]} alt="" />
          <div>
            <b>
              {flow.name[l]} <span>· {tr('第 ' + f.plan.round + ' 批', 'Batch ' + f.plan.round)}</span>
            </b>
            <p>
              {tr('本地模拟', 'Simulation')} · {team.tasks.length} {tr('位助手', 'agents')}
            </p>
          </div>
          <div className="id-spacer" />
          <Tool icon="edit" title={tr('编辑方案', 'Edit plan')} onClick={() => open('setup')}>
            {tr('编辑方案', 'Edit plan')}
          </Tool>
        </div>
        <div className="id-shift-plot">
          <Totals point={point} work={work} />
          <Trace
            points={points}
            index={index}
            move={pointTo}
            select={(i) => open('readings', { sample: points[i]!.time })}
          />
          <div className="id-trace-foot">
            <span>
              {tr('批次时间', 'Batch time')} <time>{preciseTime(point.time)}</time>
            </span>
            <span>
              {hover === null
                ? tr('最近 90 秒 · 选择读数', 'Last 90s · Pick a sample')
                : tr('单击查看计算', 'Click to inspect')}
            </span>
          </div>
        </div>
        <Owners point={point} work={work} />
        <Balance point={point} />
      </div>
    </section>
  )
}

export function Readings({ work, at }: { work: LocalWork; at?: number }) {
  const { f, tr, open, send, l, team, t } = useDesk()
  const points = useMemo(() => readings(work, f.time), [work, f.time])
  const [cursor, set] = useState(() =>
    at === undefined
      ? points.length - 1
      : points.reduce((n, p, i) => (Math.abs(p.time - at) < Math.abs(points[n]!.time - at) ? i : n), 0),
  )
  const root = useRef<HTMLDivElement>(null)
  const index = Math.min(cursor, points.length - 1)
  const point = points[index]!
  function move(next: number) {
    set(Math.max(0, Math.min(points.length - 1, next)))
    root.current?.focus({ preventScroll: true })
  }
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (
      e.key === 'Enter' &&
      e.target instanceof HTMLElement &&
      e.target.closest('button') &&
      e.target.matches(':focus-visible')
    )
      return
    switch (e.key) {
      case 'Enter':
        open(null)
        break
      case 'Home':
        move(0)
        break
      case 'End':
        move(points.length - 1)
        break
      case 'ArrowLeft':
        move(index - 1)
        break
      case 'ArrowRight':
        move(index + 1)
        break
      case 'ArrowUp':
      case 'ArrowDown': {
        const items = team.tasks
        const n = (t.slot + (e.key === 'ArrowUp' ? items.length - 1 : 1)) % items.length
        send({ type: 'choose', key: items[n]!.key })
        break
      }
      default:
        return
    }
    e.stopPropagation()
    e.preventDefault()
  }
  return (
    <div className="id-readings" data-initial="" tabIndex={-1} ref={root} onKeyDown={onKey}>
      <div className="id-readings-head">
        <img src={art[team.id]} alt="" />
        <div>
          <h3 title={team.brief.title[l]}>{team.brief.title[l]}</h3>
          <p>{tr('第 ' + f.plan.round + ' 批 · 已暂停', 'Batch ' + f.plan.round + ' · Paused')}</p>
        </div>
        <div className="id-spacer" />
        <div className="id-step-time">
          <Tool
            disabled={index === 0}
            icon="left"
            title={tr('上个采样', 'Previous sample')}
            onClick={() => move(index - 1)}
          />
          <time aria-live="polite">{preciseTime(point.time)}</time>
          <Tool
            disabled={index === points.length - 1}
            icon="right"
            title={tr('下个采样', 'Next sample')}
            onClick={() => move(index + 1)}
          />
        </div>
      </div>
      <Totals point={point} work={work} />
      <Trace
        points={points}
        index={index}
        select={move}
        move={(v) => {
          if (v !== null && root.current?.querySelector('.id-plot:active')) move(v)
        }}
      />
      <input
        type="range"
        aria-label={tr('采样位置', 'Sample position')}
        max={points.length - 1}
        min={0}
        step={1}
        value={index}
        aria-valuetext={preciseTime(point.time)}
        onChange={(e) => set(Number(e.target.value))}
      />
      <div className="id-reading-tips">
        <span>{tr('← → 回看 · Home / End 首尾', '← → Inspect · Home / End')}</span>
        <span>
          {index + 1} / {points.length} {tr('次采样', 'samples')}
        </span>
      </div>
      <Owners work={work} point={point} detail />
      <div className="id-equation">
        <Balance point={point} />
        <b>
          {num(point.checked)} + {num(point.pending)} + {num(point.untouched)} = {num(point.total)}{' '}
          {work.unit[l]}
        </b>
        <p>
          {tr(
            '数量向下取整，重试不重复计数。待复核仅表示尚未核对。',
            'Counts round down. Retries add no duplicates. Pending items have not been checked yet.',
          )}
        </p>
      </div>
      <div className="id-read-task">
        <Avatar task={t} size={29} />
        <div>
          <b>
            {t.name[l]} · {t.label[l]}
          </b>
          <p>
            {tr('打开时的任务状态', 'Task when opened')} · {preciseTime(f.time)}
          </p>
        </div>
        <StatusMark status={t.status} word />
        <span>{tr('↑ ↓ 切换任务', '↑ ↓ Tasks')}</span>
      </div>
    </div>
  )
}
