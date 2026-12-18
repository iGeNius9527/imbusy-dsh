import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ids, type Lang, type Mode } from '../../core/desk/catalog.ts'
import type { TheaterComponentInjectedProps } from '../components/ImbusyTheaterApp.tsx'
import { ImbusyTheaterView } from '../components/ImbusyTheaterApp.tsx'
import { en, zh, type ImbusyLocaleKey } from '../locales.ts'
import { highlights, type DeskAction } from './model.ts'
import {
  Context,
  formatTime,
  Icon,
  Mark,
  Modes,
  Tool,
  useDesk,
  type Pane,
  type Panel,
  type PanelTarget,
} from './parts.tsx'
import { DevelopmentOverview } from './Development.tsx'
import { WorkOverview } from './Readings.tsx'
import { World } from './World.tsx'
import { Board, FocusStrip, ProjectPicker, Story } from './Work.tsx'
import { Overlays } from './Overlays.tsx'

type Props = TheaterComponentInjectedProps & { surface: 'main' | 'sidebar-right' }
export function hostLanguage(t?: (key: ImbusyLocaleKey) => string): Lang {
  const sample = t?.('panelLabel')
  return !sample ||
    sample === 'panelLabel' ||
    sample === zh.panelLabel ||
    (/[\u4e00-\u9fff]/.test(sample) && sample !== en.panelLabel)
    ? 0
    : 1
}
function Toolbar({ onOpen }: { onOpen?: () => void }) {
  const { f, l, tr, open, send, d, state, dispatch, dock } = useDesk()
  return (
    <header className="id-top" data-no-drag="">
      <div className="id-brand">
        <Mark size={27} />
        <b>imbusy</b>
      </div>
      <button
        className="id-scene-btn"
        title={tr('选择演示场景 (E)', 'Choose a scene (E)')}
        onClick={() => open('scenes')}
      >
        <span>{f.plan.scene.title[l]}</span>
        <Icon name="down" size={15} />
      </button>
      <Modes mode={d.mode} onChange={(mode) => send({ type: 'configure', config: { mode } })} />
      <div className="id-tools">
        <Tool
          icon="briefcase"
          className="id-my-work"
          active={!!f.plan.work}
          title={tr('我的工作 (L)', 'My work (L)')}
          onClick={() => open('setup')}
        >
          <span>{tr('我的工作', 'My work')}</span>
        </Tool>
        <span className="id-mini-demo">{tr('模拟', 'Demo')}</span>
        <Tool
          icon="search"
          title={tr('搜索所有项目 (⌘K)', 'Search all projects (⌘K)')}
          onClick={() => open('search')}
        />
        <Tool
          icon={state.palette.isLight ? 'moon' : 'sun'}
          className="id-theme"
          title={tr('切换明暗 (D)', 'Toggle appearance (D)')}
          onClick={() => dispatch({ kind: 'toggle-polarity' })}
        />
        <Tool icon="settings" title={tr('演示设置 (S)', 'Settings (S)')} onClick={() => open('settings')} />
        {dock ? (
          <Tool icon="open" title={tr('展开工作台', 'Open workspace')} onClick={() => onOpen?.()} />
        ) : (
          <Tool
            icon={state.immersiveFullscreen ? 'collapse' : 'expand'}
            title={
              state.immersiveFullscreen ? tr('退出全屏', 'Exit fullscreen') : tr('全屏展示', 'Fullscreen')
            }
            onClick={() => dispatch({ kind: 'toggle-fullscreen' })}
          />
        )}
      </div>
    </header>
  )
}
function Controls() {
  const { state, tr, dispatch, send, f, l, open } = useDesk()
  const marks = useMemo(() => highlights(f.plan), [f.plan])
  const scrubbing = useRef(false)
  const forward = useRef(send)
  forward.current = send
  function scrub(next: boolean) {
    if (scrubbing.current === next) return
    scrubbing.current = next
    forward.current({ type: 'hold', hold: next })
  }
  useEffect(() => () => scrub(false), [])
  const issue = f.latest.kind === 'replay' || f.latest.kind === 'rebuild' || f.latest.kind === 'changes'
  return (
    <footer className="id-player">
      <div className="id-feed">
        <button
          className="id-round"
          onClick={() =>
            open(
              f.plan.work && !f.plan.work.development
                ? 'readings'
                : f.plan.scene.id === 'rush'
                  ? 'orders'
                  : 'events',
            )
          }
          title={tr('查看本轮详情', 'Round details')}
        >
          {tr(
            '第 ' +
              f.plan.round +
              ((f.plan.work && !f.plan.work.development) || f.plan.scene.id === 'rush' ? ' 批' : ' 轮'),
            'Round ' + f.plan.round,
          )}
        </button>
        <button
          className="id-feed-news"
          data-issue={issue}
          onClick={() => {
            send({ type: 'choose', key: f.latest.key })
            open(f.latest.file ? 'routes' : 'report', { route: f.latest.file })
          }}
        >
          <Icon name={issue ? 'alert' : 'activity'} size={16} />
          <strong>{tr('动态', 'Activity')}</strong>
          <span>{f.latest.text[l]}</span>
        </button>
        <Tool icon="replay" title={tr('查看时间线', 'Event history')} onClick={() => open('events')}>
          {tr('时间线', 'Timeline')}
        </Tool>
      </div>
      <div className="id-transport">
        <Tool
          icon="previous"
          size={16}
          title={tr('上一个事件', 'Previous event')}
          onClick={() => send({ type: 'cue', next: 'previous' })}
        />
        <Tool
          className="id-play"
          icon={state.paused ? 'play' : 'pause'}
          title={state.paused ? tr('继续 (空格)', 'Resume (Space)') : tr('暂停 (空格)', 'Pause (Space)')}
          onClick={() => dispatch({ kind: 'toggle-pause' })}
        />
        <Tool
          icon="next"
          size={16}
          title={tr('下一个事件 (.)', 'Next event (.)')}
          onClick={() => send({ type: 'cue', next: 'event' })}
        />
        <select
          className="id-speed"
          aria-label={tr('播放速度', 'Playback speed')}
          value={state.speed}
          onChange={(e) => dispatch({ kind: 'set-speed', speed: Number(e.target.value) })}
        >
          {[...new Set([0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, state.speed])]
            .sort((a, b) => a - b)
            .map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
        </select>
        <time>{formatTime(f.time)}</time>
        <div className="id-track">
          <div className="id-fill">
            <div style={{ width: (100 * f.time) / f.plan.duration + '%' }} />
          </div>
          {marks.map((e, i) => (
            <i
              key={i}
              data-hot={['replay', 'rebuild', 'changes'].includes(e.kind)}
              data-past={e.time <= f.time}
              style={{ left: (100 * e.time) / f.plan.duration + '%' }}
            />
          ))}
          <input
            type="range"
            min={0}
            max={f.plan.duration - 1}
            step={1}
            value={f.time}
            aria-label={tr('演示进度', 'Seek')}
            aria-valuetext={formatTime(f.time)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault()
                e.stopPropagation()
                send({
                  type: 'seek',
                  time: f.time + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 5000 : 1000),
                })
              }
            }}
            onChange={(e) => send({ type: 'seek', time: Number(e.target.value) })}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId)
              scrub(true)
            }}
            onLostPointerCapture={() => scrub(false)}
            onPointerUp={(e) => {
              scrub(false)
              e.currentTarget.closest<HTMLElement>('.id-desk')?.focus({ preventScroll: true })
            }}
            onPointerCancel={() => scrub(false)}
            onBlur={() => scrub(false)}
          />
        </div>
        <time>{formatTime(f.plan.duration)}</time>
        <div className="id-live">
          <i data-paused={state.paused} />
          {tr('本地模拟', 'Local demo')}
          <span>·</span>0 Token
        </div>
      </div>
    </footer>
  )
}

export function Workspace(props: Props): ReactNode {
  const { useTheater, getInitialSnapshot, dispatch, surface, attachViewer } = props
  const state = useTheater ? useTheater((s) => s) : getInitialSnapshot()
  const d = state.desk
  const f = d.frame
  const t = d.focus
  const team = f.teams[t.team]!
  const l = d.lang ?? hostLanguage(props.t)
  const tr = (zh: string, en: string) => (l ? en : zh)
  const dock = surface === 'sidebar-right'
  const [opened, setPanel] = useState<Panel>(null)
  const panel =
    (opened === 'orders' && !f.metrics.length) ||
    (opened === 'readings' && (!f.plan.work || f.plan.work.development)) ||
    (opened === 'routes' && !f.routes.length)
      ? null
      : opened
  useEffect(() => {
    if (opened !== panel || d.classic) setPanel(null)
  }, [opened, panel, d.classic])
  const [pane, setPane] = useState<Pane>('both')
  const root = useRef<HTMLDivElement>(null)
  const send = (action: DeskAction) => dispatch({ kind: 'desk', action })
  const [target, setTarget] = useState<PanelTarget>()
  const open = (name: Panel, target?: PanelTarget) => {
    setTarget(target)
    setPanel(name)
  }
  const inspect = (key: string) => {
    send({ type: 'choose', key })
    open('report')
  }
  const [visible, setVisible] = useState(true)
  const onHold =
    visible &&
    (panel === 'setup' ||
      panel === 'readings' ||
      panel === 'orders' ||
      panel === 'scenes' ||
      panel === 'search' ||
      panel === 'help')
  const viewer = useRef(attachViewer)
  viewer.current = attachViewer
  const layer = useRef(dispatch)
  layer.current = dispatch
  useEffect(() => {
    if (!onHold || d.classic) return
    const hold = (hold: boolean) => layer.current({ kind: 'desk', action: { type: 'hold', hold } })
    hold(true)
    return () => hold(false)
  }, [onHold, d.classic])
  useEffect(() => {
    if (d.classic) return
    const el = root.current!
    if (typeof IntersectionObserver === 'undefined') return viewer.current()
    let detach: (() => void) | undefined
    let shown = false
    const toggle = () => {
      setVisible(shown && !document.hidden)
      if (shown && !document.hidden) {
        detach ??= viewer.current()
      } else {
        detach?.()
        detach = undefined
      }
    }
    const observer = new IntersectionObserver((entries) => {
      shown = !!entries[0]?.isIntersecting
      toggle()
    })
    observer.observe(el)
    document.addEventListener('visibilitychange', toggle)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', toggle)
      detach?.()
    }
  }, [d.classic])
  useEffect(() => {
    if (!dock && !d.classic && !panel && visible) root.current?.focus({ preventScroll: true })
  }, [dock, d.classic, panel, visible])
  if (d.classic)
    return (
      <div className="id-legacy">
        <button onClick={() => send({ type: 'configure', config: { classic: false } })}>
          <Icon name="back" /> {tr('返回协作工作台', 'Back to workspace')}
        </button>
        <ImbusyTheaterView {...props} />
      </div>
    )
  const keydown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.nativeEvent.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      if (panel) open(null)
      else if (pane !== 'both' && d.mode === 'explore') setPane('both')
      else if (state.immersiveFullscreen) dispatch({ kind: 'toggle-fullscreen' })
      else if (d.pinned) send({ type: 'follow' })
      return
    }
    const target = e.target as HTMLElement
    if (
      target.matches('input,select,textarea,[contenteditable=true]') &&
      !(target.matches('input[type=range]') && (e.key === ' ' || e.key === 'b'))
    )
      return
    if (panel) {
      if (panel === 'report' && (e.key === 'z' || (e.key === 'Enter' && target.matches('[role=dialog]')))) {
        open(null)
        e.stopPropagation()
        e.preventDefault()
      }
      return
    }
    if (e.altKey || e.ctrlKey || e.metaKey) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        e.stopPropagation()
        open('search')
      }
      return
    }
    if (target.closest('button') && (e.key === 'Enter' || e.key === ' ') && target.matches(':focus-visible'))
      return
    const index = f.plan.work ? -1 : ids.indexOf(f.plan.scene.id)
    const config = (mode: Mode) => send({ type: 'configure', config: { mode } })
    const key = e.shiftKey && e.key.length === 1 ? e.key.toUpperCase() : e.key
    switch (key) {
      case 'L':
      case 'l':
        open('setup')
        break
      case 'e':
        open('scenes')
        break
      case 's':
        open('settings')
        break
      case 'w':
        config('kanban')
        break
      case 'u':
        setPane('both')
        config('explore')
        break
      case 'U':
      case 'y':
        if (d.mode !== 'explore') config('explore')
        setPane(key === 'U' ? 'world' : 'story')
        break
      case 'b':
        config(d.mode === 'explore' ? 'kanban' : 'explore')
        break
      case 'n':
      case 'N':
        send({
          type: 'configure',
          config: {
            scene:
              ids[((index < 0 && key === 'N' ? 0 : index) + (key === 'n' ? 1 : ids.length - 1)) % ids.length],
          },
        })
        break
      case 'I':
        send({ type: 'language', lang: l ? 0 : 1 })
        break
      case 'r':
        send({ type: 'next-round' })
        break
      case 'o':
        send({ type: 'tour' })
        break
      case 'x':
        send({ type: 'showcase' })
        break
      case 'd':
        dispatch({ kind: 'toggle-polarity' })
        break
      case ' ':
        dispatch({ kind: 'toggle-pause' })
        break
      case '.':
      case ',':
        send({ type: 'cue', next: e.key === '.' ? 'event' : 'exchange' })
        break
      case 'End':
        send({ type: 'follow' })
        break
      case 'z':
      case 'Enter':
        if (f.plan.work && !f.plan.work.development && key === 'Enter') open('readings')
        else inspect(t.key)
        break
      case 'f': {
        const opts = ['all', 'open', 'attention', 'review', 'done'] as const
        if (d.mode === 'explore') config('kanban')
        else send({ type: 'filter', filter: opts[(opts.indexOf(d.filter) + 1) % opts.length]! })
        break
      }
      case 'F':
      case '!':
      case '/':
        open('search')
        break
      case '?':
        open('help')
        break
      case 'PageDown':
      case 'PageUp':
        send({ type: 'team', index: t.team + (e.key === 'PageDown' ? 1 : -1) })
        break
      case 'ArrowLeft':
      case 'ArrowRight':
        if (d.mode === 'explore') send({ type: 'team', index: t.team + (e.key === 'ArrowLeft' ? -1 : 1) })
        else send({ type: 'step', delta: e.key === 'ArrowLeft' ? -1 : 1, horizontal: true })
        break
      case 'ArrowDown':
      case 'ArrowUp':
        send({ type: 'step', delta: e.key === 'ArrowDown' ? 1 : -1 })
        break
      case '<':
      case '>':
        send({ type: 'trace', direction: e.key === '<' ? 'up' : 'down' })
        break
      case '[':
      case ']':
        dispatch({ kind: 'adjust-speed', delta: e.key === '[' ? 'slower' : 'faster' })
        break
      case '-':
      case '+':
      case '=':
        if (f.plan.work) open('setup')
        else send({ type: 'configure', config: { size: f.plan.size + (e.key === '-' ? -1 : 1) } })
        break
      default:
        return
    }
    e.stopPropagation()
    e.preventDefault()
  }
  return (
    <Context.Provider
      value={{ state, d, f, t, team, l, tr, dispatch, send, inspect, open, dock, pane, setPane }}
    >
      <div
        ref={root}
        lang={l ? 'en' : 'zh-CN'}
        data-work={!!f.plan.work}
        data-eco={state.eco}
        data-mac={typeof navigator !== 'undefined' && /^Mac/.test(navigator.platform)}
        className={
          'id-desk' + (dock ? ' is-dock' : '') + (!dock && state.immersiveFullscreen ? ' is-full' : '')
        }
        data-tone={state.palette.isLight ? 'light' : 'dark'}
        data-paused={state.paused || onHold}
        tabIndex={0}
        onKeyDown={keydown}
        onClick={(e) => {
          if (e.detail && !panel && (e.target as Element).closest('button'))
            root.current?.focus({ preventScroll: true })
        }}
        onPointerDown={(e) => {
          if (!panel && !dock && !(e.target as HTMLElement).closest('button,input,select'))
            root.current?.focus({ preventScroll: true })
        }}
      >
        {/* Harness keeps right tabs mounted when another panel is visible.
            Leave only the observer target in the hidden tab. */}
        {visible && (
          <>
            <Toolbar onOpen={props.onOpenFullStudio} />
            <div className="id-content">
              {d.mode === 'explore' ? (
                <div className="id-explore" data-pane={pane}>
                  {f.plan.work?.development ? (
                    <DevelopmentOverview run={f.plan.work.development} />
                  ) : f.plan.work ? (
                    <WorkOverview work={f.plan.work} />
                  ) : (
                    <World />
                  )}
                  {f.teams.length > 1 && (
                    <div className="id-mini-projects">
                      <ProjectPicker mini />
                    </div>
                  )}
                  <div className="id-right">
                    <Story />
                    <FocusStrip />
                  </div>
                </div>
              ) : (
                <>
                  <Board />
                  <FocusStrip />
                </>
              )}
            </div>
            <Controls />
            {panel && <Overlays panel={panel} target={target} />}
          </>
        )}
      </div>
    </Context.Provider>
  )
}
