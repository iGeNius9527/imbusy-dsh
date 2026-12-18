import { useId, useState } from 'react'
import { briefs } from '../../core/desk/catalog.ts'
import { statuses, transitText, type RouteView, type TeamView } from '../../core/desk/frame.ts'
import { art } from './art.ts'
import { Avatar, FacePile, Icon, nameOf, num, PaneButton, StatusMark, Tool, useDesk } from './parts.tsx'
import { highlightCode } from './syntax.tsx'

type Point = readonly [x: number, y: number]
const positions: Record<number, Point[]> = {
  2: [
    [25, 36],
    [75, 57],
  ],
  3: [
    [22, 31],
    [76, 30],
    [49, 72],
  ],
  6: [
    [17, 30],
    [49.5, 14.3],
    [17, 70],
    [49.5, 54.3],
    [82, 38.6],
    [82, 78.6],
  ],
}

export const ORDER_SERVICE_DIFFS: ReadonlyArray<readonly [before: string, after: string, lang: string]> = [
  ['// Submit twice → creates 2 orders', '// Submit twice → returns same order ID', 'Rust'],
  ['let order = insert(cart)?;', 'let order = orders.find_or_create(key, cart)?;', 'Rust'],
  ['return create(request)', 'return placeOnce(request.Key, request.Cart)', 'Go'],
  ['<button onClick={place}>', '<button disabled={pending} onClick={place}>', 'TypeScript'],
  ['assert run.finished', 'assert len(run.orders_for(cart)) == 1', 'Python'],
  ['INDEX idx_created (created_at)', 'UNIQUE INDEX uniq_checkout (buyer_id, checkout_key)', 'Sql'],
  ['session.retry()', 'session.retry(request_id=checkout_key)', 'Python'],
  ['rows.push(order);', 'orders.try_emplace(checkout_key, order);', 'Cpp'],
]

function path(a: Point, b: Point) {
  const [x, y] = a,
    [xx, yy] = b
  if (x === xx) {
    const bend = x < 50 ? -14 : 14
    return [a, [x + bend, y + 11], [xx + bend, yy - 9], b] as const
  }
  return [
    a,
    [x + (xx - x) * 0.33, y + (yy - y) * 0.33],
    [x + (xx - x) * 0.67, y + (yy - y) * 0.67],
    b,
  ] as const
}

function point(points: readonly Point[], t: number): Point {
  const u = 1 - t
  const at = (i: 0 | 1) =>
    u * u * u * points[0]![i] +
    3 * u * u * t * points[1]![i] +
    3 * t * t * u * points[2]![i] +
    t * t * t * points[3]![i]
  return [at(0), at(1)]
}

function Road({
  route: r,
  pos,
  hover,
  setHover,
}: {
  route: RouteView
  pos: Point[]
  hover: boolean
  setHover: (file: string) => void
}) {
  const { l, f, open, send } = useDesk()
  const curve = path(pos[r.from]!, pos[r.to]!)
  const d =
    'M' +
    curve[0].join(',') +
    ' C' +
    curve
      .slice(1)
      .map((p) => p.join(','))
      .join(' ')
  const fail = r.state === 'repair' || r.state === 'verify'
  const moving = r.state === 'sending' || r.state === 'resend'
  const label =
    nameOf(f.teams[r.from]!, l) +
    ' → ' +
    nameOf(f.teams[r.to]!, l) +
    ' · ' +
    r.name[l] +
    ' · ' +
    transitText[r.state][l]
  function inspect() {
    send({ type: 'choose', key: fail ? r.fixer : r.target })
    open('routes', { route: r.file })
    setHover('')
  }
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      onFocus={() => setHover(r.file)}
      onBlur={() => setHover('')}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.stopPropagation()
          e.preventDefault()
          inspect()
        }
      }}
      className="id-road"
      data-link={r.file}
      data-state={r.state}
      data-hover={hover}
      onMouseEnter={() => setHover(r.file)}
      onMouseLeave={() => setHover('')}
      onClick={inspect}
    >
      <path className="id-hit" d={d} />
      <path className="id-base" d={d} />
      <path className="id-route" d={d} />
      {moving && <path className="id-flow" d={d} />}
    </g>
  )
}

function RoutePin({ route: r, pos, hover }: { route: RouteView; pos: Point[]; hover: boolean }) {
  const curve = path(pos[r.from]!, pos[r.to]!)
  const midT = r.from === 3 && r.to === 5 ? 0.6 : 0.5
  const center = point(curve, midT)
  const next = point(curve, midT + 0.015)
  const angle = (Math.atan2(next[1] - center[1], next[0] - center[0]) * 180) / Math.PI
  const fail = r.state === 'repair' || r.state === 'verify'
  return (
    <span
      aria-hidden="true"
      className="id-route-pin"
      data-state={r.state}
      data-fail={fail}
      data-hover={hover}
      style={{ left: center[0] + '%', top: center[1] + '%' }}
    >
      {fail ? (
        <b>!</b>
      ) : r.state === 'accepted' ? (
        <Icon name="check" size={10} />
      ) : (
        <svg viewBox="0 0 12 12" width="10" height="10" style={{ transform: 'rotate(' + angle + 'deg)' }}>
          <path d="M3.2 2.2 9.4 6 3.2 9.8Z" fill="currentColor" />
        </svg>
      )}
    </span>
  )
}

function Cargo({ route: r, pos }: { route: RouteView; pos: Point[] }) {
  if (r.state !== 'sending' && r.state !== 'resend') return null
  const [x, y] = point(path(pos[r.from]!, pos[r.to]!), r.travel)
  return (
    <span
      aria-hidden="true"
      className="id-cargo"
      data-resend={r.state === 'resend'}
      style={{ left: x + '%', top: y + '%' }}
    >
      <Icon name="package" size={13} />
    </span>
  )
}

function Place({ item, pos }: { item: TeamView; pos: Point }) {
  const { team, l, send, pane, setPane } = useDesk()
  const actor = item.lead
  const title = nameOf(item, l)
  const company = briefs[item.id].company[l]
  return (
    <button
      className="id-place"
      aria-pressed={item === team}
      data-project={item.id}
      data-status={item.status}
      style={{ left: pos[0] + '%', top: pos[1] + '%' }}
      onClick={(e) => {
        send({ type: 'team', index: item.index })
        if (
          pane === 'world' &&
          ((e.currentTarget.closest('.id-desk')?.clientWidth ?? 0) < 720 || e.detail === 2)
        )
          setPane('both')
      }}
      title={
        company +
        ' · ' +
        title +
        ' · ' +
        statuses[item.status][l] +
        ' ' +
        item.pc +
        '%' +
        (actor.duty ? '\n' + actor.name[l] + ' · ' + actor.label[l] : '')
      }
    >
      <span className="id-ground" />
      <img src={art[item.id]} alt="" draggable={false} />
      {actor.duty && (
        <span className="id-busy" data-status={actor.status}>
          <svg viewBox="0 0 34 34" aria-hidden="true">
            <circle
              cx="17"
              cy="17"
              r="15"
              pathLength="100"
              fill="none"
              strokeWidth="3"
              stroke="var(--status)"
              strokeLinecap="round"
              strokeDasharray={actor.pc + ' 100'}
              transform="rotate(-90 17 17)"
            />
          </svg>
          <Avatar task={actor} size={22} />
        </span>
      )}
      <span className="id-caption">
        <b>
          <StatusMark status={item.status} />
          {title}
        </b>
        <span>
          {company}
          <em>{item.pc}%</em>
        </span>
      </span>
    </button>
  )
}

function StudioSolo() {
  const { team, l, tr, t, f, send } = useDesk()
  const b = briefs[team.id]
  const tracks = team.tasks.slice(0, 3)
  const badges = [
    ['SCRIPT', tr('文案', 'Script')],
    ['VISUAL', tr('分镜', 'Storyboard')],
    ['MASTER', tr('成片', 'Cut & Audio')],
  ] as const
  const stageReady = tracks.filter((tk) => tk.status === 'done').length
  const phaseLabel =
    f.time >= team.approved
      ? tr('试播通过', 'Phone preview passed')
      : stageReady >= 2
        ? tr('成片剪辑中', 'Compositing cut')
        : stageReady >= 1
          ? tr('绘制双杯分镜', 'Illustrating mugs')
          : tr('撰写周末文案', 'Drafting copy')
  return (
    <div className="id-solo is-studio">
      <div className="id-solo-head">
        <img src={art[team.id]} alt="" />
        <div>
          <strong>{b.title[l]}</strong>
          <p>{b.goal[l]}</p>
          <div className="id-solo-progress">
            <FacePile team={team} />
            <div className="id-bar">
              <i style={{ width: team.pc + '%' }} />
            </div>
            <b>{team.pc}%</b>
          </div>
        </div>
      </div>

      <div className="id-studio-monitor" data-phase={stageReady}>
        <div className="id-studio-bar">
          <span className="id-studio-rec">
            <i />
            {phaseLabel}
          </span>
          <span>1080×1920 · 24 fps</span>
        </div>
        <div className="id-studio-canvas">
          <div className="id-mug-scene" aria-hidden="true">
            <div className="id-mug is-coral">
              <i />
            </div>
            <div className="id-mug is-sky">
              <i />
              <em>-50%</em>
            </div>
          </div>
          <div className="id-studio-copy">
            <small>{tr('周末限定 · 周六至周日', 'WEEKEND OFFER · SAT–SUN')}</small>
            <b>{tr('马克杯第二件半价', '50% off your second mug')}</b>
            <span>{b.rule[l]}</span>
          </div>
        </div>
        <div className="id-studio-tracks">
          {tracks.map((item, idx) => {
            const badge = badges[idx] ?? badges[2]
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={t.key === item.key}
                data-status={item.status}
                onClick={() => send({ type: 'choose', key: item.key })}
              >
                <span className="id-track-tag">{badge[0]}</span>
                <Avatar task={item} size={20} />
                <span className="id-track-name">{item.name[l]} · {item.label[l]}</span>
                <span className="id-track-meter">
                  <i style={{ width: (item.status === 'done' ? 100 : item.pc) + '%' }} />
                </span>
                <code>{item.file}</code>
                <StatusMark status={item.status} />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function EngineeringSolo() {
  const { team, l, tr, t, f, send, inspect } = useDesk()
  const b = briefs[team.id]
  const sample = ORDER_SERVICE_DIFFS[t.slot % ORDER_SERVICE_DIFFS.length]!
  const verified = f.time >= team.approved
  const reviewing = f.time >= team.review && !verified
  const log = f.plan.events
    .filter((e) => e.time <= f.time)
    .slice(-2)
    .reverse()
  return (
    <div className="id-solo is-dev">
      <div className="id-solo-head">
        <img src={art[team.id]} alt="" />
        <div>
          <strong>{b.title[l]}</strong>
          <p>{b.goal[l]}</p>
          <div className="id-solo-progress">
            <FacePile team={team} />
            <div className="id-bar">
              <i style={{ width: team.pc + '%' }} />
            </div>
            <b>{team.pc}%</b>
          </div>
        </div>
      </div>

      <div className="id-solo-patch">
        <div className="id-solo-patch-head">
          <Icon name="code" size={15} />
          <code>{t.file}</code>
          <small>{t.ticket}</small>
          <span className="id-spacer" />
          <button
            type="button"
            className="id-solo-inspect"
            title={tr('查看任务详情', 'Open task details')}
            onClick={() => inspect(t.key)}
          >
            <Avatar task={t} size={19} />
            <span>{t.name[l]}</span>
          </button>
        </div>
        <div className="id-solo-code">
          <div data-op="-">
            <span>1</span>
            <b>−</b>
            <code>{highlightCode(sample[0], sample[2])}</code>
          </div>
          <div data-op="+">
            <span>2</span>
            <b>+</b>
            <code>{highlightCode(sample[1], sample[2])}</code>
          </div>
        </div>
      </div>

      <div className="id-solo-bench" data-verified={verified} data-review={reviewing}>
        <div className="id-bench-row">
          <Icon name={verified ? 'check' : 'activity'} size={15} />
          <b>{tr('连点幂等回归', 'Double-click idempotency')}</b>
          <span className="id-spacer" />
          <strong>
            {verified
              ? tr('2 次点击 → 1 笔订单', '2 clicks → 1 order')
              : reviewing
                ? tr('审查回归结果', 'Reviewing test')
                : tr('验证幂等拦截中', 'Verifying guard')}
          </strong>
        </div>
        {log.length > 0 && (
          <div className="id-bench-events">
            {log.map((e) => (
              <button
                type="button"
                key={e.kind + e.time}
                onClick={() => send({ type: 'choose', key: e.key })}
                aria-pressed={t.key === e.key}
              >
                <i />
                <span>{e.text[l]}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Solo() {
  const { team, l, tr, t, f, send } = useDesk()
  if (team.id === 'store-video') return <StudioSolo />
  if (team.id === 'order-service') return <EngineeringSolo />
  const b = briefs[team.id]
  const log = f.plan.events
    .filter((e) => e.time <= f.time)
    .slice(-3)
    .reverse()
  return (
    <div className="id-solo">
      <img src={art[team.id]} alt="" />
      <strong>{b.title[l]}</strong>
      <p>{b.goal[l]}</p>
      <div className="id-solo-progress">
        <FacePile team={team} />
        <div className="id-bar">
          <i style={{ width: team.pc + '%' }} />
        </div>
        <b>{team.pc}%</b>
      </div>
      <section>
        <h4>{tr('项目动态', 'Recent activity')}</h4>
        {log.map((e) => (
          <button
            key={e.kind + e.time}
            onClick={() => send({ type: 'choose', key: e.key })}
            aria-pressed={t.key === e.key}
          >
            <i />
            {e.text[l]}
          </button>
        ))}
      </section>
    </div>
  )
}

function Metrics() {
  const { f, team, tr, l, send, open } = useDesk()
  return (
    <div className="id-metrics">
      {f.metrics.length
        ? f.metrics.map((m) => (
            <button
              key={m.team}
              aria-pressed={team.index === m.team}
              onClick={() => (m.team === 0 ? open('orders') : send({ type: 'team', index: m.team }))}
              title={m.team === 0 ? tr('检查本批订单', 'Inspect orders') : nameOf(f.teams[m.team]!, l)}
            >
              <span>{m.name[l]}</span>
              <b data-empty={m.value === null}>{num(m.value)}</b>
            </button>
          ))
        : [
            [tr('项目', 'Projects'), f.teams.length],
            [tr('助手', 'Agents'), f.byKey.size],
            [tr('进行中', 'Active'), [...f.byKey.values()].filter((t) => t.duty).length],
            [tr('已完成', 'Done'), f.teams.reduce((n, tm) => n + tm.done, 0)],
          ].map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <b>{value}</b>
            </div>
          ))}
    </div>
  )
}

export function World() {
  const { f, tr, l, open, pane } = useDesk()
  const uid = 'isogrid' + useId().replace(/:/g, '')
  const [hover, setHover] = useState('')
  const route = f.routes.find((r) => r.file === hover)
  const pos = positions[f.teams.length]!
  const companies = new Set(f.teams.map((t) => briefs[t.id].company[0])).size
  return (
    <section className="id-world">
      <div className="id-section-head">
        <h3>
          <Icon name="globe" size={18} />
          {f.teams.length === 1
            ? f.teams[0]!.id === 'store-video'
              ? tr('创作预览', 'Studio preview')
              : f.teams[0]!.id === 'order-service'
                ? tr('工程现场', 'Live engineering')
                : tr('世界树', 'World tree')
            : tr('世界树', 'World tree')}
        </h3>
        <span>
          {companies} {tr('家公司', companies === 1 ? 'company' : 'companies')} · {f.teams.length}{' '}
          {tr('个项目', f.teams.length === 1 ? 'project' : 'projects')}
          <span className="id-overview-count">
            {' '}
            · {f.byKey.size} {tr('位助手', 'agents')}
          </span>
        </span>
        <div className="id-spacer" />
        {pane === 'world' && (
          <div className="id-world-legend">
            {(['active', 'review', 'fix', 'wait', 'done'] as const).map((s) => (
              <span key={s}>
                <StatusMark status={s} word />{' '}
                {
                  f.teams.filter(
                    (t) =>
                      t.status === s ||
                      (s === 'wait' && t.status === 'ready') ||
                      (s === 'fix' && t.status === 'blocked'),
                  ).length
                }
              </span>
            ))}
          </div>
        )}
        {f.routes.length > 0 && (
          <Tool icon="layers" title={tr('查看全部交接', 'View handoffs')} onClick={() => open('routes')}>
            {tr('交接', 'Handoffs')} {f.routes.filter((r) => r.state === 'accepted').length}/{f.routes.length}
          </Tool>
        )}
        <PaneButton view="world" />
      </div>
      <div className="id-world-content">
        <svg className="id-grid" width="100%" height="100%" aria-hidden="true">
          <defs>
            <pattern id={uid} width="64" height="32" patternUnits="userSpaceOnUse">
              <path d="M0 0 64 32M0 32 64 0" stroke="currentColor" fill="none" strokeWidth=".75" />
              <circle cx="32" cy="16" r="1.3" fill="currentColor" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={'url(#' + uid + ')'} />
        </svg>
        {f.teams.length === 1 ? (
          <Solo />
        ) : (
          <div className="id-map" data-count={f.teams.length}>
            <svg
              className="id-paths"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              role="group"
              aria-label={tr('交接路线', 'Handoff routes')}
            >
              {f.routes.map((r) => (
                <Road key={r.file} route={r} pos={pos} hover={hover === r.file} setHover={setHover} />
              ))}
            </svg>
            {f.routes.map((r) => (
              <RoutePin key={'pin' + r.file} route={r} pos={pos} hover={hover === r.file} />
            ))}
            {f.teams.map((item, i) => (
              <Place key={item.id} item={item} pos={pos[i]!} />
            ))}
            {f.routes.map((r) => (
              <Cargo key={'parcel' + r.file} route={r} pos={pos} />
            ))}
            {route && (
              <div className="id-map-tip" aria-hidden="true">
                <div>
                  <Avatar task={f.byKey.get(route.source)!} size={24} />
                  {f.byKey.get(route.source)!.name[l]}
                  <Icon name="arrow" size={15} />
                  <Avatar task={f.byKey.get(route.target)!} size={24} />
                  {f.byKey.get(route.target)!.name[l]}
                  <code>{route.file}</code>
                </div>
                <span>
                  {route.name[l]} · {transitText[route.state][l]}
                  {route.current !== null ? ' · ' + num(route.current) + ' / ' + num(route.expected) : ''}
                </span>
              </div>
            )}
            {!f.routes.length && (
              <p className="id-parallel">
                {tr('三个团队分别推进，没有前后依赖', 'These teams work independently.')}
              </p>
            )}
          </div>
        )}
      </div>
      <Metrics />
    </section>
  )
}
