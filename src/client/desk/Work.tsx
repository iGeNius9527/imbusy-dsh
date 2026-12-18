import { useEffect, useRef, useLayoutEffect } from 'react'
import { phases } from '../../core/desk/catalog.ts'
import { lane, matches, statuses, type Filter, type TaskView } from '../../core/desk/frame.ts'
import { workflows } from '../../core/desk/workflows.ts'
import { BuildSteps } from './Development.tsx'
import { BatchStrip } from './Readings.tsx'
import { art } from './art.ts'
import {
  Avatar,
  FacePile,
  Icon,
  nameOf,
  PaneButton,
  StatusMark,
  Tool,
  typeOfTask,
  useDesk,
} from './parts.tsx'

function useReveal(active: boolean, key?: string) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!active || !ref.current) return
    // Scroll just the panel, never the conversation or the desktop frame.
    const target = ref.current
    let parent = target.parentElement
    while (parent && !parent.classList.contains('id-desk')) {
      if (parent.hasAttribute('data-reveal')) {
        const box = parent.getBoundingClientRect()
        const child = target.getBoundingClientRect()
        if (child.top < box.top) parent.scrollTop += child.top - box.top - 12
        if (child.bottom > box.bottom) parent.scrollTop += child.bottom - box.bottom + 12
        if (child.left < box.left) parent.scrollLeft += child.left - box.left - 12
        if (child.right > box.right) parent.scrollLeft += child.right - box.right + 12
      }
      parent = parent.parentElement
    }
  }, [active, key])
  return ref
}

function TaskNode({ item }: { item: TaskView }) {
  const { l, t, inspect, send } = useDesk()
  const selected = t.key === item.key
  const ref = useReveal(selected)
  return (
    <button
      type="button"
      ref={ref}
      data-key={item.key}
      data-status={item.status}
      aria-pressed={selected}
      className="id-node"
      title={item.name[l] + ' · ' + item.label[l] + ' · ' + item.reason[l]}
      onClick={() => send({ type: 'choose', key: item.key })}
      onDoubleClick={() => inspect(item.key)}
    >
      <span className="id-node-label">{item.label[l]}</span>
      <span className="id-node-owner">
        <Avatar task={item} size={21} />
        <span>{item.name[l]}</span>
        <span className="id-spacer" />
        {item.duty && <small>{item.pc}%</small>}
        <StatusMark status={item.status} />
      </span>
      {item.duty && <span className="id-line" style={{ width: item.pc + '%' }} />}
    </button>
  )
}

function Wires({ row, prev }: { row: TaskView[]; prev: TaskView[] }) {
  const { t } = useDesk()
  const live = prev.every((q) => q.status === 'done')
  return (
    <svg className="id-wires" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      {[prev, row].flatMap((list, index) => {
        const count = list.length > 3 ? 1 : list.length
        return list.slice(0, count).map((a, j) => {
          const x = ((j + 0.5) * 100) / count
          const top = index === 0 ? 0 : 30
          const selected = list.length > 3 ? list.some((i) => i.key === t.key) : t.key === a.key
          const linked =
            !selected &&
            (list.length > 3
              ? list.some((i) => t.up.includes(i.key) || t.down.includes(i.key))
              : t.up.includes(a.key) || t.down.includes(a.key))
          const bend = x < 50 ? Math.min(x + 3, 50) : Math.max(x - 3, 50)
          return (
            <path
              key={index + a.key}
              vectorEffect="non-scaling-stroke"
              data-lit={live}
              data-active={selected}
              data-linked={linked}
              d={'M' + x + ' ' + top + ' Q' + x + ' 15 ' + bend + ' 15H50'}
            />
          )
        })
      })}
    </svg>
  )
}

export function ProjectPicker({ mini = false }: { mini?: boolean }) {
  const { team, f, l, tr, send, d } = useDesk()
  const ref = useReveal(true, team.id)
  return (
    <div
      className={'id-projects' + (mini ? ' is-mini' : '')}
      data-reveal=""
      aria-label={tr('项目', 'Projects')}
    >
      {!mini && (
        <button
          className="id-all"
          aria-pressed={d.allProjects}
          onClick={() => send({ type: 'all-projects' })}
        >
          <Icon name="layers" size={15} />
          {tr('全部项目', 'All projects')}
        </button>
      )}
      {f.teams.map((p) => (
        <button
          ref={p === team ? ref : undefined}
          key={p.id}
          aria-pressed={p === team && (mini || !d.allProjects)}
          onClick={() => send({ type: 'team', index: p.index })}
        >
          <img src={art[p.id]} draggable={false} alt="" />
          <span>{nameOf(p, l)}</span>
          <small>{p.pc}%</small>
        </button>
      ))}
    </div>
  )
}

export function Story() {
  const { d, f, team, l, tr, send, open } = useDesk()
  const b = team.brief
  const group = team.id === 'store-video' ? 'studio' : team.id === 'order-service' ? 'dev' : 'shop'
  const incoming = team.inputs.filter((d) => d.state !== 'accepted')
  const problem = incoming.find((r) => f.time >= r.repair)
  const need = problem ?? incoming[0]
  const review = f.time >= team.review && f.time < team.approved
  return (
    <section className="id-story">
      <div className="id-section-head">
        <h3>
          <Icon name="tree" size={18} />
          {tr('故事树', 'Story tree')}
        </h3>
        {f.routes.length > 0 && (
          <Tool
            className="id-small-links"
            icon="layers"
            title={tr('查看全部交接', 'View handoffs')}
            onClick={() => open('routes')}
          >
            {tr('交接', 'Handoffs')}
          </Tool>
        )}
        <div className="id-spacer" />
        <Tool
          icon="follow"
          active={!d.pinned}
          title={tr('跟随当前进展', 'Follow activity')}
          onClick={() => send({ type: 'follow' })}
        >
          {d.pinned ? tr('恢复跟随', 'Follow') : tr('跟随中', 'Following')}
        </Tool>
        <PaneButton view="story" />
      </div>
      <div className="id-story-info">
        <div>
          <h2>{b.title[l]}</h2>
          <span>
            {team.done}/{team.tasks.length} {tr('已完成', 'done')}
          </span>
          <div className="id-spacer" />
          <FacePile team={team} />
        </div>
        <p title={b.goal[l]}>{b.goal[l]}</p>
      </div>
      <div className="id-story-scroll" data-reveal="">
        <div className="id-story-body" data-many={team.tasks.length > 9}>
          {need && (
            <button
              className="id-input-link"
              data-warn={!!problem}
              onClick={() => send({ type: 'choose', key: problem ? need.fixer : need.source })}
            >
              <Icon name={problem ? 'alert' : 'branch'} size={14} />
              {problem
                ? problem.issue?.[l]
                : tr('等待', 'Awaiting') + ' ' + incoming.map((d) => d.name[l]).join(l === 0 ? '、' : ' + ')}
              <Icon name="right" size={14} />
            </button>
          )}
          {team.rows.map((row, i) => (
            <div className="id-tier" key={i}>
              {i > 0 && <Wires row={row} prev={team.rows[i - 1]!} />}
              <div
                className="id-tier-items"
                data-wrapped={row.length > 3}
                aria-label={
                  f.plan.work
                    ? workflows[f.plan.work.spec.profile].steps[row[0]!.stage]!.stage[l]
                    : phases[group][row[0]!.stage]![l]
                }
              >
                {row.map((task) => (
                  <TaskNode item={task} key={task.key} />
                ))}
              </div>
            </div>
          ))}
          {review && (
            <button className="id-approval" onClick={() => send({ type: 'choose', key: team.lead.key })}>
              <StatusMark status={team.lead.status} />
              {team.lead.name[l]} · {team.lead.label[l]} <Icon name="right" size={14} />
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

function Card({ item, grouped }: { item: TaskView; grouped: boolean }) {
  const { t, l, f, d, tr, inspect, send } = useDesk()
  const team = f.teams[item.team]!
  const [icon, type] = typeOfTask(item, team.id)
  const [priority, color] =
    item.status === 'fix' || (team.id === 'order-service' && item.slot === 1)
      ? [tr('紧急', 'Urgent'), 'red']
      : item.stage === 0 || item.slot === 1 || item.slot === 2
        ? [tr('高', 'High'), 'orange']
        : [tr('普通', 'Normal'), 'gray']
  const active = item.key === t.key
  const ref = useReveal(active)
  const next = f.byKey.get(item.down[0] ?? '')
  const note =
    item.status === 'done'
      ? next
        ? tr('交给 ', 'To ') + next.name[l]
        : tr('已完成', 'Completed')
      : item.reason[l] === item.label[l]
        ? next
          ? tr('下一步交给 ', 'Next · ') + next.name[l]
          : team.brief.rule[l]
        : item.reason[l]
  return (
    <button
      className="id-card"
      data-key={item.key}
      ref={ref}
      data-status={item.status}
      aria-pressed={active}
      onClick={() => send({ type: 'choose', key: item.key })}
      onDoubleClick={() => inspect(item.key)}
    >
      <span className="id-card-kind">
        <Icon name={icon} size={14} />
        <span>{f.plan.work && item.output ? item.output[l] : d.allProjects ? nameOf(team, l) : type[l]}</span>
        {!f.plan.work && <small className="id-ticket-code">{item.ticket}</small>}
        <i />
        <em data-priority={color}>{priority}</em>
      </span>
      <b>{item.label[l]}</b>
      {!grouped && (
        <span className="id-card-desc" title={note}>
          {note}
        </span>
      )}
      <span className="id-card-owner">
        <Avatar task={item} />
        {item.name[l]}
        <span className="id-spacer" />
        <StatusMark status={item.status} />
        {item.duty ? item.pc + '%' : statuses[item.status][l]}
      </span>
      {item.duty && (
        <span className="id-bar">
          <i style={{ width: item.pc + '%' }} />
        </span>
      )}
    </button>
  )
}
const filters: Array<[Filter, string, string]> = [
  ['all', '全部', 'All'],
  ['open', '未完成', 'Open'],
  ['attention', '需处理', 'Attention'],
  ['review', '待核对', 'Review'],
  ['done', '已完成', 'Done'],
]
export function Board() {
  const { team, f, l, tr, d, send, state } = useDesk()
  const dev = team.id === 'order-service'
  const pool = d.allProjects ? [...f.byKey.values()] : team.tasks
  const tasks = pool.filter((t) => matches(t, d.filter))
  const lead = d.allProjects ? f.active : team.lead
  const blocked = pool.filter((w) => w.status === 'blocked' && w.up[0] === lead.key).length
  const update =
    lead.status === 'done'
      ? d.allProjects
        ? f.plan.scene.outcome[l]
        : team.brief.rule[l]
      : lead.name[l] +
        ' · ' +
        lead.label[l] +
        (blocked
          ? tr('，' + blocked + ' 项任务等待处理', ' · ' + blocked + ' waiting')
          : lead.status === 'review'
            ? ' · ' + lead.reason[l]
            : '')
  const columns = [
    tr('待开始', 'To do'),
    dev ? tr('开发中', 'In development') : tr('进行中', 'In progress'),
    dev ? tr('测试与审查', 'Test & review') : tr('核对与交接', 'Verification'),
    tr('已完成', 'Done'),
  ]
  const grid = useRef<HTMLDivElement>(null)
  const positions = useRef(new Map<string, DOMRect>())
  const order = tasks.map((t) => t.key + lane[t.status]).join(',')
  useLayoutEffect(() => {
    const prev = positions.current
    const now = new Map<string, DOMRect>()
    const animate =
      !d.allProjects && !state.eco && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    grid.current?.querySelectorAll<HTMLElement>('[data-key]').forEach((button) => {
      const key = button.dataset.key!
      const rect = button.getBoundingClientRect()
      now.set(key, rect)
      const start = prev.get(key)
      if (!animate || !start || !button.animate || start.x === rect.x) return
      // A ticket keeps its identity as it is promoted across lanes. Let the
      // destination fade in from the side without painting over other lanes.
      button.animate(
        [
          { transform: 'translateX(' + Math.sign(start.x - rect.x) * 18 + 'px)', opacity: 0.25 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 260, easing: 'ease-out' },
      )
    })
    positions.current = now
  }, [order, d.allProjects, state.eco])
  return (
    <section className="id-board">
      {f.plan.work?.development ? (
        <BuildSteps run={f.plan.work.development} />
      ) : (
        f.plan.work && <BatchStrip work={f.plan.work} />
      )}
      {f.teams.length > 1 && <ProjectPicker />}
      <div className="id-board-head">
        <div className="id-title-wrap">
          {d.allProjects ? (
            <>
              <Icon name="layers" size={24} />
              <div>
                <h2>
                  {tr('全部项目', 'All projects')} · {f.byKey.size} {tr('位助手', 'agents')}
                </h2>
                <p data-status={lead.status} title={update}>
                  {update}
                </p>
              </div>
            </>
          ) : (
            <>
              <img src={art[team.id]} alt="" />
              <div>
                <h2>{nameOf(team, l)}</h2>
                <p data-status={lead.status} title={update}>
                  {update}
                </p>
              </div>
            </>
          )}
        </div>
        <div className="id-spacer" />
        <div className="id-filter">
          <Icon name="filter" size={16} />
          {filters.map(([value, zh, en]) => (
            <button
              key={value}
              aria-pressed={d.filter === value}
              onClick={() => send({ type: 'filter', filter: value })}
            >
              {tr(zh, en)}
              <small>{pool.filter((t) => matches(t, value)).length}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="id-columns" ref={grid} data-reveal="">
        {columns.map((label, i) => {
          const col = tasks.filter((t) => lane[t.status] === i)
          const blocked = col.filter((t) => t.status === 'blocked')
          const first = blocked[0]
          const dependency = first?.up[0]
          const group =
            !!dependency &&
            blocked.length >= 2 &&
            blocked.every((t) => t.up[0] === dependency && t.reason[l] === first!.reason[l])
          return (
            <section className="id-col" key={i} data-col={i}>
              <div>
                <i />
                {label}
                <span>{col.length}</span>
              </div>
              {group && (
                <button
                  className="id-group"
                  title={tr('定位负责人', 'Find owner')}
                  onClick={() => send({ type: 'choose', key: dependency! })}
                >
                  <Icon name="alert" size={14} />
                  {blocked.length} {tr('项', 'tasks')} · {first!.reason[l]}
                  <Icon name="right" size={14} />
                </button>
              )}
              <div data-reveal="" className="id-col-body">
                {col.map((t) => (
                  <Card key={t.key} item={t} grouped={group && t.status === 'blocked'} />
                ))}
                {!col.length && <p>{tr('暂无任务', 'No tasks')}</p>}
              </div>
            </section>
          )
        })}
      </div>
    </section>
  )
}

export function FocusStrip() {
  const { l, tr, t, team, send, inspect, f } = useDesk()
  const nav = (dir: 'up' | 'down') => {
    const p = f.byKey.get(t[dir][0] ?? '')
    return (
      <Tool
        disabled={!p}
        icon={dir === 'up' ? 'back' : 'arrow'}
        title={
          (dir === 'up' ? tr('上游', 'Upstream') : tr('下游', 'Downstream')) +
          (p ? ' · ' + p.name[l] + ' ' + p.label[l] : '')
        }
        onClick={() => send({ type: 'trace', direction: dir })}
      >
        {p ? (
          <span>
            <small>{dir === 'up' ? tr('上游', 'Upstream') : tr('下游', 'Downstream')}</small>
            {p.name[l]}
            <span>{' · ' + p.label[l]}</span>
          </span>
        ) : null}
      </Tool>
    )
  }
  return (
    <div className="id-focus-strip" data-status={t.status}>
      <button className="id-focus-action" onClick={() => inspect(t.key)}>
        <Avatar task={t} size={36} />
        <span>
          <b>
            {t.name[l]}
            <i /> {t.label[l]} <StatusMark status={t.status} word />
          </b>
          <span>{t.reason[l] === t.label[l] ? team.brief.rule[l] : t.reason[l]}</span>
        </span>
      </button>
      <div className="id-neighbors">
        {nav('up')}
        {nav('down')}
      </div>
      <Tool
        className="is-primary"
        title={tr('查看任务详情', 'Open task report')}
        onClick={() => inspect(t.key)}
      >
        {tr('详情', 'Details')}
        <Icon name="right" size={14} />
      </Tool>
    </div>
  )
}
