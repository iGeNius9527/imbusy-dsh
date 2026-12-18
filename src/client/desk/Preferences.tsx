import { type TheaterComponentInjectedProps } from '../components/ImbusyTheaterApp.tsx'
import { ids, scenes, type Mode, type SceneId } from '../../core/desk/catalog.ts'
import { hostLanguage } from './Workspace.tsx'
import { Mark } from './parts.tsx'

export function Preferences({
  useTheater,
  getInitialSnapshot,
  t,
  dispatch,
  onOpenFullStudio,
}: Omit<TheaterComponentInjectedProps, 'layoutSeed' | 'attachViewer'>) {
  const s = useTheater ? useTheater((s) => s) : getInitialSnapshot()
  const { desk: d } = s
  const l = d.lang ?? hostLanguage(t)
  const tr = (a: string, b: string) => (l ? b : a)
  const config = (scene: SceneId | 'work', mode?: Mode) =>
    dispatch({ kind: 'desk', action: { type: 'configure', config: { scene, mode, classic: false } } })
  return (
    <div className="id-prefs" data-tone={s.palette.isLight ? 'light' : 'dark'}>
      <div>
        <Mark />
        <b>imbusy · {tr('协作工作台', 'Workspace')}</b>
      </div>
      <p>
        {tr(
          '在地图上追踪交接，切换到看板查看同一批任务。所有活动均为本地模拟。',
          'Track handoffs on the map and inspect the same work on a board. Entirely simulated.',
        )}
      </p>
      <div>
        <select
          value={d.frame.plan.scene.id}
          aria-label={tr('场景', 'Scene')}
          onChange={(e) => config(e.target.value as SceneId)}
        >
          {d.frame.plan.work && <option value="work">{tr('我的工作', 'My work')}</option>}
          {ids.map((id) => (
            <option key={id} value={id}>
              {scenes[id].title[l]}
            </option>
          ))}
        </select>
        <select
          value={d.mode}
          aria-label={tr('视图', 'Mode')}
          onChange={(e) => config(d.frame.plan.scene.id, e.target.value as Mode)}
        >
          <option value="explore">{tr('探索', 'Explore')}</option>
          <option value="kanban">{tr('看板', 'Kanban')}</option>
        </select>
        <button
          onClick={() => {
            config(d.frame.plan.scene.id, d.mode)
            onOpenFullStudio?.()
          }}
        >
          {tr('打开工作台', 'Open workspace')}
        </button>
      </div>
    </div>
  )
}
