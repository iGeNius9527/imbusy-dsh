import { createContext, useContext, type ReactNode } from 'react'
import type { Lang, Mode, Text } from '../../core/desk/catalog.ts'
import { statuses, type Frame, type Status, type TaskView, type TeamView } from '../../core/desk/frame.ts'
import type { ImbusyTheaterSnapshot, TheaterAction } from '../controller.ts'
import type { DeskAction, DeskSnapshot } from './model.ts'
import { people } from './art.ts'

const paths = {
  briefcase:
    'M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2M9 7V4h6v3M2 12q10 5 20 0M12 13v3',
  chart: 'M3 3v18h18M6 15l5-6 4 3 6-8M16 4h5v5',
  folder: 'M3 6a2 2 0 0 1 2-2h5l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6zM2 11h20',
  edit: 'm5 15 11-11q1-1 2 0l2 2q1 1 0 2L9 19l-5 1zM14 6l4 4',
  bin: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  save: 'M4 4h13l3 3v13H4zM8 4v6h8V4M8 20v-6h8v6',
  explore: 'M3 9 8 4l8 3 5-3v14l-5 3-8-3-5 3z M8 4v14m8-11v14',
  board: 'M3 4h18v16H3zM9 4v16m6-16v16M6 8h0m6 0h0m6 0h0',
  branch:
    'M4 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m0 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 8v8m0-6c0 6 12 5 12-1M16 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  tree: 'M9 3h6v5H9zM2 16h6v5H2zM16 16h6v5h-6zM12 8v4M5 16v-4h14v4',
  globe: 'M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0m0 0h18M12 3C7 8 7 16 12 21Q19 12 12 3',
  down: 'm6 9 6 6 6-6',
  right: 'm9 6 6 6-6 6',
  left: 'm15 6-6 6 6 6',
  search: 'M3 10a7 7 0 1 0 14 0 7 7 0 0 0-14 0m12 5 6 6',
  sun: 'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 2v1m0 18v1m10-10h-1M3 12H2m17-7-1 1M6 18l-1 1m14 0-1-1M5 5l1 1',
  moon: 'M21 14a9 9 0 0 1-11-11A9.2 9.2 0 1 0 21 14Z',
  settings:
    'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  expand: 'M9 3H3v6m18 0V3h-6M3 15v6h6m6 0h6v-6',
  collapse: 'M3 9h6V3m6 0v6h6M9 21v-6H3m18 0h-6v6',
  play: 'M6 4v16l14-8Z',
  pause: 'M6 4h3v16H6zM15 4h3v16h-3z',
  next: 'M5 5v14l10-7ZM19 5v14',
  previous: 'M19 5v14L9 12ZM5 5v14',
  reset: 'M3 10A9 9 0 1 1 5 18M3 4v6h6',
  close: 'M6 6l12 12M6 18 18 6',
  check: 'm5 12 5 5L20 7',
  people:
    'M3 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1M6 7.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0m10-3a3.3 3.3 0 0 1 0 6.4m2 4c2 .8 3 2 3 5',
  clock: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m9-5v5l3 2',
  flag: 'M5 21V4c6-5 9 5 15 0v10c-6 5-9-5-15 0',
  alert: 'M12 3 2 20h20L12 3Zm0 6v4m0 3.5v.2',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  activity: 'M2 12h5l3-9 4 18 3-9h5',
  layers: 'M2 8 12 3l10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  filter: 'M3 5h18M6 12h12M9 19h6',
  follow: 'M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0m5 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0M2 12h3m14 0h3M12 2v3m0 14v3',
  file: 'M5 3h9l5 5v13H5ZM13 3v6h6M9 13h6m-6 4h4',
  checkBox: 'M9 12l2 2 5-5M4 4h16v16H4z',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v2',
  bug: 'm8 6-2-3m10 3 2-3M7 10h10M7 15v-5a5 5 0 0 1 10 0v5a5 5 0 0 1-10 0Zm0-4L3 9m4 5H3m4 3-4 2m14-8 4-2m-4 5h4m-4 3 4 2',
  code: 'm8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18',
  package: 'm3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10m-4.5-17.5 9 5',
  replay: 'M3 10a9 9 0 1 1 0 4M3 5v5h5M12 7v5l3 2',
  loop: 'M3 10V9a3 3 0 0 1 3-3h14m-4-4 4 4-4 4m5 4v1a3 3 0 0 1-3 3H4m4 4-4-4 4-4',
  plus: 'M5 12h14m-7-7v14',
  minus: 'M5 12h14',
  list: 'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  open: 'M13 4h7v7m0-7L10 14M10 5H4v15h15v-6',
  pin: 'M7 3h10l-1 8 3 4H5l3-4ZM12 15v6',
  help: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m6-3c0-4 6-4 6 0 0 2-3 2-3 4m0 4h.01',
}
export type SymbolName = keyof typeof paths
export function Icon({ name, size = 17 }: { name: SymbolName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={['play', 'pause', 'previous', 'next'].includes(name) ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={name === 'check' ? 2.6 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}
export function Mark({ size = 26, mono = false }: { size?: number; mono?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill={mono ? 'none' : '#3569f5'} />
      <path
        fill={mono ? 'currentColor' : 'white'}
        d="m16 5 11 5.8L16 17 5 10.8zM5 14.4l11 6.2 11-6.2v4L16 24.6 5 18.4z"
      />
      <path fill={mono ? 'currentColor' : '#bcd6ff'} d="m16 17 11-6.2V15l-11 6zM5 18l11 6.2v3.3L5 21.3z" />
    </svg>
  )
}
export type Panel =
  | 'setup'
  | 'readings'
  | 'scenes'
  | 'settings'
  | 'search'
  | 'events'
  | 'report'
  | 'routes'
  | 'orders'
  | 'help'
  | null
export type PanelTarget = { sample?: number; route?: string; order?: number }
export type Pane = 'both' | 'world' | 'story'
type DeskContext = {
  pane: Pane
  setPane: (pane: Pane) => void
  d: DeskSnapshot
  f: Frame
  team: TeamView
  t: TaskView
  l: Lang
  tr: (zh: string, en: string) => string
  dispatch: (action: TheaterAction) => void
  send: (action: DeskAction) => void
  open: (name: Panel, target?: PanelTarget) => void
  inspect: (key: string) => void
  state: ImbusyTheaterSnapshot
  dock: boolean
}
export const Context = createContext<DeskContext>(null!)
export function useDesk() {
  return useContext(Context)
}
export function Tool({
  icon,
  title,
  onClick,
  active,
  children,
  disabled,
  className = '',
  size,
}: {
  icon?: SymbolName
  title: string
  onClick: () => void
  active?: boolean
  children?: ReactNode
  disabled?: boolean
  className?: string
  size?: number
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={'id-tool ' + className}
      disabled={disabled}
      onClick={onClick}
    >
      {icon && <Icon name={icon} size={size} />}
      {children}
    </button>
  )
}
const colors = ['#fbe2ce', '#ceeafa', '#f4dfcd', '#e7e3fd', '#d0eae6', '#fce3ef', '#d7e4ff', '#f8edc9']
export function Avatar({ task, size = 26 }: { task: TaskView; size?: number }) {
  return (
    <span className="id-avatar" style={{ width: size, height: size, background: colors[task.portrait % 8] }}>
      <img src={people[task.portrait]} alt="" draggable={false} />
    </span>
  )
}
export function FacePile({ team }: { team: TeamView }) {
  return (
    <div className="id-faces">
      {team.tasks.slice(0, 4).map((task) => (
        <Avatar key={task.key} task={task} size={26} />
      ))}
      {team.tasks.length > 4 && <span>+{team.tasks.length - 4}</span>}
    </div>
  )
}
export function StatusMark({ status, word = false }: { status: Status; word?: boolean }) {
  const { l } = useDesk()
  return (
    <span className="id-status" data-status={status} title={statuses[status][l]}>
      <span className="id-state-icon">
        {status === 'done' ? (
          <Icon name="check" size={12} />
        ) : status === 'blocked' || status === 'fix' ? (
          '!'
        ) : null}
      </span>
      {word && statuses[status][l]}
    </span>
  )
}
export function formatTime(time: number) {
  const seconds = Math.floor(time / 1000)
  return [Math.floor(seconds / 60), seconds % 60].map((v) => String(v).padStart(2, '0')).join(':')
}
export const num = (value: number | null) => (value === null ? '—' : value.toLocaleString('en-US'))
export const nameOf = (team: TeamView, l: Lang) => team.brief.title[l]
export function typeOfTask(t: TaskView, project: string): [SymbolName, Text] {
  if (t.status === 'fix' && t.duty?.kind !== 'work') return ['alert', ['修复', 'Fix']]
  if (t.status === 'review') return ['checkBox', ['核验', 'Review']]
  if (project === 'order-service') {
    if (t.slot === 1 || t.slot === 0) return ['bug', ['缺陷', 'Bug']]
    if (t.stage === 4) return ['checkBox', ['测试', 'Test']]
    return ['code', ['开发', 'Development']]
  }
  if (project === 'store-video') return ['file', ['创作', 'Creative']]
  return t.stage === 2
    ? ['arrow', ['交接', 'Handoff']]
    : t.stage === 4
      ? ['checkBox', ['核对', 'Check']]
      : ['package', ['任务', 'Task']]
}

export function Modes({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const { tr } = useDesk()
  return (
    <div className="id-modes">
      {(['explore', 'kanban'] as const).map((m, i) => (
        <button key={m} type="button" aria-pressed={mode === m} onClick={() => onChange(m)}>
          <Icon name={i === 0 ? 'explore' : 'board'} size={16} />
          {i === 0 ? tr('探索', 'Explore') : tr('看板', 'Kanban')}
        </button>
      ))}
    </div>
  )
}

export function PaneButton({ view }: { view: 'world' | 'story' }) {
  const { pane, setPane, tr, f } = useDesk()
  const expanded = pane === view
  return (
    <>
      <Tool
        className="id-pane-toggle"
        icon={expanded ? 'collapse' : 'expand'}
        size={15}
        title={
          expanded
            ? tr('双树同屏 (u)', 'Show both trees (u)')
            : view === 'world'
              ? f.plan.work?.development
                ? tr('放大代码与测试 (U)', 'Expand code & tests (U)')
                : f.plan.work
                  ? tr('放大曲线 (U)', 'Expand chart (U)')
                  : tr('放大世界树 (U)', 'Expand map (U)')
              : tr('放大故事树 (y)', 'Expand story (y)')
        }
        onClick={() => setPane(expanded ? 'both' : view)}
      />
      <Tool
        className="id-pane-switch"
        icon={view === 'world' ? 'tree' : 'explore'}
        size={15}
        title={
          view === 'world'
            ? tr('查看故事树', 'Show tasks')
            : f.plan.work?.development
              ? tr('查看代码与测试', 'Show code & tests')
              : f.plan.work
                ? tr('查看进度曲线', 'Show chart')
                : tr('查看世界树', 'Show map')
        }
        onClick={() => setPane(view === 'world' ? 'both' : 'world')}
      >
        {view === 'world'
          ? tr('任务', 'Tasks')
          : f.plan.work?.development
            ? tr('代码', 'Code')
            : f.plan.work
              ? tr('曲线', 'Chart')
              : tr('地图', 'Map')}
      </Tool>
    </>
  )
}
