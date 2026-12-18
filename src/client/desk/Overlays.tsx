import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ids, scenes, type Mode, type SceneId } from '../../core/desk/catalog.ts'
import type { Milestone } from '../../core/desk/plan.ts'
import { search, transitText } from '../../core/desk/frame.ts'
import {
  Avatar,
  formatTime,
  Icon,
  Modes,
  nameOf,
  num,
  StatusMark,
  Tool,
  useDesk,
  type Panel,
  type PanelTarget,
} from './parts.tsx'
import { art } from './art.ts'
import { WorkSetup } from './WorkSetup.tsx'
import { Readings } from './Readings.tsx'
import { Orders } from './Orders.tsx'
import { Report } from './Report.tsx'

function ScenePicker() {
  const { d, f, l, tr, send, open } = useDesk()
  const [selected, set] = useState<SceneId>(f.plan.work ? 'rush' : f.plan.scene.id)
  const [override, change] = useState<Mode | null>(null)
  const mode =
    override ?? (selected === f.plan.scene.id ? d.mode : selected === 'software' ? 'kanban' : 'explore')
  const choose = (id: SceneId) => set(id)
  const apply = () => {
    send({ type: 'configure', config: { scene: selected, mode } })
    open(null)
  }
  return (
    <div
      className="id-picker"
      tabIndex={-1}
      data-initial=""
      onKeyDown={(e) => {
        if (e.key.toLowerCase() === 'l') open('setup')
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp')
          choose(ids[(ids.indexOf(selected) + (e.key === 'ArrowUp' ? ids.length - 1 : 1)) % ids.length]!)
        else if (e.key === 'ArrowRight' || e.key === 'w') change('kanban')
        else if (e.key === 'ArrowLeft' || e.key === 'u') change('explore')
        else if (
          e.key === 'Enter' &&
          (e.target === e.currentTarget ||
            e.currentTarget.querySelector('.id-scene-list [aria-pressed=true]') === e.target)
        )
          apply()
        else return
        e.preventDefault()
      }}
    >
      <div className="id-pick-head">
        <Modes mode={mode} onChange={change} />
        <Tool icon="briefcase" title={tr('我的工作 (L)', 'My work (L)')} onClick={() => open('setup')}>
          {tr('我的工作', 'My work')}
        </Tool>
      </div>
      <div className="id-scene-list">
        {ids.map((id) => {
          const scene = scenes[id]
          return (
            <button
              key={id}
              data-scene={id}
              aria-pressed={id === selected}
              onClick={() => choose(id)}
              onDoubleClick={() => {
                send({ type: 'configure', config: { scene: id, mode } })
                open(null)
              }}
            >
              <img
                src={art[id === 'rush' ? 'label-desk' : id === 'handoff' ? 'stock-hold' : scene.teams[0]!]}
                alt=""
              />
              <span>
                <b>
                  {scene.title[l]}
                  <small>{scene.category[l]}</small>
                </b>
                <span>{scene.objective[l]}</span>
              </span>
              {id === selected && <Icon name="check" />}
            </button>
          )
        })}
      </div>
      <div className="id-actions">
        <span>
          {scenes[selected].teams.length}{' '}
          {tr('个项目', scenes[selected].teams.length === 1 ? 'project' : 'projects')} ·{' '}
          {selected === f.plan.scene.id
            ? f.byKey.size
            : scenes[selected].teams.length * scenes[selected].size}{' '}
          {tr('位助手', 'agents')}
        </span>
        <Tool title={tr('取消', 'Cancel')} onClick={() => open(null)}>
          {tr('取消', 'Cancel')}
        </Tool>
        <Tool className="is-primary" title={tr('确认', 'Apply')} onClick={apply}>
          {selected === f.plan.scene.id ? tr('应用', 'Apply') : tr('切换场景', 'Switch scene')}
        </Tool>
      </div>
    </div>
  )
}

function Settings() {
  const { d, f, l, tr, send, dispatch, state, open } = useDesk()
  const [size, setSize] = useState(f.plan.size)
  const prefs = state.themeSlug === 'dsh-auto' ? 'auto' : state.palette.isLight ? 'light' : 'dark'
  return (
    <div className="id-settings">
      <div>
        <b>{tr('界面语言', 'Language')}</b>
        <select
          aria-label={tr('界面语言', 'Language')}
          value={d.lang ?? 'auto'}
          onChange={(e) =>
            send({
              type: 'language',
              lang: e.target.value === 'auto' ? null : e.target.value === '1' ? 1 : 0,
            })
          }
        >
          <option value="auto">{tr('跟随应用', 'Automatic')}</option>
          <option value="0">简体中文</option>
          <option value="1">English</option>
        </select>
      </div>
      <div>
        <b>{tr('外观', 'Appearance')}</b>
        <select
          aria-label={tr('外观', 'Appearance')}
          value={prefs}
          onChange={(e) =>
            dispatch({
              kind: 'set-theme',
              theme:
                e.target.value === 'auto' ? 'dsh-auto' : e.target.value === 'light' ? 'light' : 'tokyo-night',
            })
          }
        >
          <option value="auto">{tr('跟随应用', 'Automatic')}</option>
          <option value="light">{tr('浅色', 'Light')}</option>
          <option value="dark">{tr('深色', 'Dark')}</option>
        </select>
      </div>
      {f.plan.work ? (
        <div>
          <b>
            {tr('我的工作', 'My work')} · {size} {tr('位助手', 'agents')}
          </b>
          <div className="id-spacer" />
          <Tool icon="edit" title={tr('编辑方案', 'Edit plan')} onClick={() => open('setup')}>
            {tr('编辑方案', 'Edit plan')}
          </Tool>
        </div>
      ) : (
        <>
          <div>
            <div>
              <b>{tr('每组人数', 'Agents per project')}</b>
              <p>
                {size * f.teams.length} {tr('位助手，应用后本轮重播', 'agents. Applying restarts the batch.')}
              </p>
            </div>
            <div className="id-stepper">
              <Tool
                icon="minus"
                disabled={size <= 1}
                title={tr('减少', 'Remove')}
                onClick={() => setSize(size - 1)}
              />
              <strong>{size}</strong>
              <Tool
                icon="plus"
                disabled={size >= 24}
                title={tr('增加', 'Add')}
                onClick={() => setSize(size + 1)}
              />
            </div>
          </div>
          <div className="id-presets">
            {[1, 3, 5, 8, 12, 16, 24].map((n) => (
              <button key={n} aria-pressed={size === n} onClick={() => setSize(n)}>
                {n}
              </button>
            ))}
            <Tool
              title={tr('应用人数', 'Apply size')}
              disabled={size === f.plan.size}
              className="is-primary"
              onClick={() => {
                send({ type: 'configure', config: { size } })
                open(null)
              }}
            >
              {tr('应用', 'Apply')}
            </Tool>
          </div>
        </>
      )}
      {(
        [
          [
            tr('巡览项目', 'Tour projects'),
            tr('每 9 秒切换，手动选择时停止', 'Every 9 seconds until you select a task.'),
            d.tour,
            () => send({ type: 'tour' }),
          ],
          [
            tr('轮播五个场景', 'Play all five scenes'),
            tr('当前场景结束后自动切换', 'Switch at the end of a batch.'),
            d.showcase,
            () => send({ type: 'showcase' }),
          ],
          [
            tr('节能模式', 'Energy saver'),
            tr('降低更新频率，减少动画', 'Fewer updates and less motion.'),
            state.eco,
            () => dispatch({ kind: 'toggle-eco' }),
          ],
        ] as const
      )
        .slice(f.plan.work ? 2 : 0)
        .map(([label, desc, value, click]) => (
          <div key={label}>
            <div>
              <b>{label}</b>
              <p>{desc}</p>
            </div>
            <button
              className="id-switch"
              role="switch"
              aria-checked={value}
              aria-label={label}
              onClick={click}
            >
              <i />
            </button>
          </div>
        ))}
      <button
        onClick={() => {
          send({ type: 'next-round' })
          open(null)
        }}
      >
        <Icon name="next" />
        {tr('开始下一轮', 'Start next round')}
      </button>
      <button
        onClick={() => {
          send({ type: 'restart' })
          open(null)
        }}
      >
        <Icon name="reset" />
        {tr('从第一轮重新播放', 'Restart from round one')}
      </button>
      <button onClick={() => open('help')}>
        <Icon name="help" />
        {tr('使用说明与快捷键', 'Help and shortcuts')}
        <Icon name="right" />
      </button>
      <button
        onClick={() => {
          open(null)
          send({ type: 'configure', config: { classic: true } })
        }}
      >
        <Icon name="layers" />
        {tr('打开经典工作台', 'Open classic studio')}
        <Icon name="right" />
      </button>
      <p>
        {tr(
          '所有项目和人物均为虚构。演示不会发送消息、执行代码或调用模型。',
          'Fictional teams and tasks. Demos never message anyone, run the displayed code or call a model.',
        )}
      </p>
    </div>
  )
}
function Search() {
  const { f, l, tr, inspect } = useDesk()
  const [query, set] = useState('')
  const [index, select] = useState(0)
  const list = search(f, query, l)
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest' })
  }, [index])
  return (
    <div className="id-search">
      <div>
        <Icon name="search" />
        <input
          type="search"
          data-initial=""
          value={query}
          placeholder={tr('搜索负责人、任务、项目或文件', 'Search people, tasks, projects or files')}
          onChange={(e) => {
            set(e.target.value)
            select(0)
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || !list.length) return
            if (e.key === 'Enter') inspect((list[index] ?? list[0])!.key)
            else if (e.key === 'ArrowDown' || e.key === 'ArrowUp')
              select((index + list.length + (e.key === 'ArrowDown' ? 1 : -1)) % list.length)
            else return
            e.preventDefault()
          }}
        />
        <span>{list.length}</span>
      </div>
      <section>
        {list.map((tt, i) => (
          <button
            key={tt.key}
            ref={i === index ? ref : null}
            aria-pressed={i === index}
            onClick={() => inspect(tt.key)}
          >
            <Avatar task={tt} size={32} />
            <span>
              <b>
                {tt.name[l]} · {tt.label[l]}
              </b>
              <span>
                {nameOf(f.teams[tt.team]!, l)} · {tt.ticket}
              </span>
            </span>
            <StatusMark status={tt.status} word />
          </button>
        ))}
        {!list.length && <p>{tr('没有匹配的任务', 'No matching tasks')}</p>}
      </section>
    </div>
  )
}

function Timeline() {
  const { f, l, tr, open, send } = useDesk()
  const jump = (event: Milestone, pin = false) => {
    send({ type: 'seek', time: event.time })
    send(pin ? { type: 'choose', key: event.key } : { type: 'follow' })
    open(null)
  }
  const chapters = f.plan.events.flatMap((e) => {
    const title = (
      {
        start: tr('开始', 'Start'),
        fork: f.byKey.get(e.key)?.team === 0 ? tr('分头处理', 'Split orders') : tr('包裹出库', 'Dispatch'),
        replay: tr('回执去重', 'Duplicates'),
        rebuild: tr('补发单号', 'Missing ID'),
        join: f.byKey.get(e.key)?.team === 3 ? tr('仓库合单', 'Match orders') : tr('通知买家', 'Notify'),
        changes: f.plan.work?.development ? tr('测试未通过', 'Test failure') : tr('退回补充', 'Changes'),
        verify: f.plan.work?.development ? tr('修复后复测', 'Retest') : undefined,
        release: tr('验收完成', 'Outcome'),
        handoff: f.plan.work?.development
          ? tr('复测通过并交接', 'Handoff')
          : f.teams.length === 2
            ? tr('交出清单', 'Handoff')
            : undefined,
        review: f.teams.length === 1 && e.time === f.teams[0]!.review ? tr('审查', 'Review') : undefined,
        progress: f.teams.length === 1 && e.time > 0 ? f.plan.byKey.get(e.key)?.title[l] : undefined,
      } as Partial<Record<Milestone['kind'], string>>
    )[e.kind]
    return title ? [{ title, e }] : []
  })
  return (
    <div className="id-history">
      <h4>{tr('跳到关键片段', 'Jump to a moment')}</h4>
      <div className="id-chapters">
        {chapters.map(({ e, title }, i) => (
          <button
            key={e.time + e.key + e.kind}
            onClick={() => jump(e)}
            aria-pressed={e.time <= f.time && (chapters[i + 1]?.e.time ?? Infinity) > f.time}
            data-cue={e.kind}
          >
            <time>{formatTime(e.time)}</time>
            {title}
          </button>
        ))}
      </div>
      <p>
        {tr('本轮动态 · 点击回看并锁定任务', 'History · Select an event to pin the task')} ·{' '}
        {tr('第 ' + f.plan.round + ' 轮', 'Round ' + f.plan.round)}
      </p>
      {f.plan.events
        .filter((e) => e.time <= f.time)
        .reverse()
        .map((e) => {
          const tt = f.byKey.get(e.key)!
          return (
            <button key={e.kind + e.key + e.time + e.file} onClick={() => jump(e, true)}>
              <time>{formatTime(e.time)}</time>
              <i data-hot={['changes', 'rebuild', 'replay'].includes(e.kind)} />
              <span>
                <b>{e.text[l]}</b>
                <span>
                  {nameOf(f.teams[tt.team]!, l)}
                  {e.file ? ' · ' + e.file : ''}
                </span>
              </span>
            </button>
          )
        })}
    </div>
  )
}

function Routes({ route }: { route?: string }) {
  const { f, t, l, tr, inspect, open } = useDesk()
  const pane = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = pane.current!
    const current =
      list.querySelector<HTMLElement>('[data-route-target=true]') ??
      list.querySelector<HTMLElement>('[data-hot=true]')
    if (current) list.scrollTop += current.getBoundingClientRect().top - list.getBoundingClientRect().top - 18
  }, [route])
  return (
    <div className="id-routes" ref={pane}>
      {f.metrics.length > 0 && (
        <Tool icon="list" title={tr('本批订单明细', 'Order details')} onClick={() => open('orders')}>
          {tr('本批订单明细', 'Order details')} <Icon name="right" size={14} />
        </Tool>
      )}
      {f.routes.map((r) => {
        const source = f.byKey.get(r.source)!
        const dest = f.byKey.get(r.target)!
        const fixer = f.byKey.get(r.fixer)!
        const issue = r.issue && f.time >= r.repair && f.time < r.accepted
        const button = (key: string, team: number) => {
          const item = f.byKey.get(key)!
          return (
            <button onClick={() => inspect(key)}>
              <Avatar task={item} size={25} />
              <span>
                {nameOf(f.teams[team]!, l)}
                <b>{item.name[l]}</b>
              </span>
            </button>
          )
        }
        return (
          <section
            key={r.file}
            data-route-target={route === r.file}
            data-active={
              route ? route === r.file : t.key === r.source || t.key === r.target || t.key === r.fixer
            }
            data-hot={!!issue}
          >
            <div>
              <b>{r.name[l]}</b>
              <span>{transitText[r.state][l]}</span>
            </div>
            <div>
              {button(source.key, r.from)}
              <Icon name="arrow" />
              {button(dest.key, r.to)}
            </div>
            {issue && (
              <button className="id-fix-link" onClick={() => inspect(fixer.key)}>
                {r.issue![l]} · {fixer.name[l]} <Icon name="right" />
              </button>
            )}
            {r.affectedOrder !== null && f.time >= r.repair && (
              <button className="id-order-link" onClick={() => open('orders', { order: r.affectedOrder! })}>
                {tr('追踪订单', 'Trace order')} {String(r.affectedOrder).padStart(4, '0')}
                <Icon name="right" size={14} />
              </button>
            )}
            <footer>
              <span>{r.file}</span>
              {r.current !== null && (
                <b>
                  {num(r.current)} / {num(r.expected)}
                </b>
              )}
            </footer>
          </section>
        )
      })}
    </div>
  )
}
function Help() {
  const { tr } = useDesk()
  return (
    <div className="id-help">
      <p>
        {tr(
          '世界树展示项目之间的交接，故事树展示当前项目内的任务。点选任务可追踪前后关系，双击查看交付依据。',
          'The world tree links projects. The story tree links tasks. Select a task to trace its dependencies, double-click it to see evidence.',
        )}
      </p>
      {[
        ['e', tr('选择场景和模式', 'Choose scene and mode')],
        ['L', tr('我的工作 · 软件开发或批量任务', 'My work · Software or batch workflows')],
        ['Enter', tr('批量任务回看曲线，开发任务查看改动', 'Batch history or example changes')],
        ['b · u · w', tr('切换模式、探索、看板', 'Switch mode, explore, board')],
        ['f', tr('轮换看板筛选', 'Cycle filters')],
        ['U · y · u', tr('放大世界树、放大故事树、双树同屏', 'Map only, story only, both')],
        ['⌘K · /', tr('跨项目搜索', 'Search all projects')],
        ['↑ ↓', tr('选择任务', 'Select task')],
        ['PgUp · PgDn', tr('切换项目', 'Change project')],
        ['< >', tr('追溯上游、跟进下游', 'Trace upstream / downstream')],
        ['Z', tr('查看报告', 'View report')],
        ['End', tr('跟随进展', 'Follow activity')],
        ['Space', tr('暂停或继续', 'Pause / resume')],
        ['.  ,', tr('下个事件、下次交接', 'Next event / exchange')],
        ['[ ]', tr('调整速度', 'Adjust speed')],
        ['o · x · r', tr('巡览项目、轮播场景、开始下一轮', 'Tour projects, scenes, next round')],
        ['d · I', tr('明暗切换、切换语言', 'Appearance / language')],
        ['s · ?', tr('设置、帮助', 'Settings / help')],
        ['Esc', tr('关闭面板或退出全屏', 'Close or exit fullscreen')],
      ].map(([key, label]) => (
        <div key={key}>
          <span>{label}</span>
          <kbd>{key}</kbd>
        </div>
      ))}
    </div>
  )
}

export function Overlays({ panel, target }: { panel: NonNullable<Panel>; target?: PanelTarget }) {
  const { tr, open, state, dispatch } = useDesk()
  const modal = useRef<HTMLDivElement>(null)
  const title = {
    setup: tr('我的工作', 'My work'),
    readings: tr('批量进度', 'Batch progress'),
    orders: tr('本批订单明细', 'Order details'),
    settings: tr('演示设置', 'Settings'),
    scenes: tr('选择演示', 'Choose a demo'),
    search: tr('搜索任务', 'Find a task'),
    report: tr('任务详情', 'Task details'),
    routes: tr('项目交接', 'Handoffs'),
    events: tr('时间线', 'Timeline'),
    help: tr('使用说明', 'Help'),
  }[panel]
  const side = ['report', 'routes', 'events', 'settings'].includes(panel)
  useEffect(() => {
    const root = modal.current!
    ;(root.querySelector<HTMLElement>('[data-initial]') ?? root).focus({ preventScroll: true })
  }, [panel])
  function trap(e: KeyboardEvent) {
    if (e.key !== 'Tab') return
    const items = [
      ...modal.current!.querySelectorAll<HTMLElement>(
        'button:not(:disabled),input:not([hidden]),textarea,select,[tabindex="0"]',
      ),
    ]
    const a = items[0],
      b = items.at(-1)
    if (e.shiftKey && (e.target === a || e.target === modal.current)) {
      b?.focus()
      e.preventDefault()
    }
    if (!e.shiftKey && e.target === b) {
      a?.focus()
      e.preventDefault()
    }
  }
  return (
    <div
      className="id-shade"
      data-side={side}
      onClick={(e) => {
        if (e.currentTarget === e.target) open(null)
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={trap}
        ref={modal}
        key={panel}
        data-panel={panel}
        className="id-modal"
      >
        <header>
          <h2>{title}</h2>
          <div className="id-spacer" />
          {['report', 'events', 'routes'].includes(panel) && (
            <Tool
              icon={state.paused ? 'play' : 'pause'}
              title={tr('暂停或继续', 'Pause or resume')}
              onClick={() => dispatch({ kind: 'toggle-pause' })}
            >
              {state.paused ? tr('继续', 'Resume') : tr('暂停', 'Pause')}
            </Tool>
          )}
          <Tool icon="close" title={tr('关闭', 'Close')} onClick={() => open(null)} />
        </header>
        {panel === 'setup' ? (
          <WorkSetup />
        ) : panel === 'readings' && state.desk.frame.plan.work ? (
          <Readings work={state.desk.frame.plan.work} at={target?.sample} />
        ) : panel === 'orders' ? (
          <Orders key={state.desk.frame.plan.round} order={target?.order} />
        ) : panel === 'scenes' ? (
          <ScenePicker />
        ) : panel === 'settings' ? (
          <Settings />
        ) : panel === 'search' ? (
          <Search />
        ) : panel === 'events' ? (
          <Timeline />
        ) : panel === 'routes' ? (
          <Routes route={target?.route} />
        ) : panel === 'help' ? (
          <Help />
        ) : (
          <Report />
        )}
      </div>
    </div>
  )
}
