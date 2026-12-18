import { useDesk, Icon, Avatar, formatTime, nameOf, num, StatusMark } from './parts.tsx'
import { phases } from '../../core/desk/catalog.ts'
import { kinds } from '../../core/desk/samples.ts'
import { workflows } from '../../core/desk/workflows.ts'
import { transitText, type TaskView } from '../../core/desk/frame.ts'
import { CheckResult, FileExample } from './Development.tsx'
import { ORDER_SERVICE_DIFFS } from './World.tsx'
import { highlightCode } from './syntax.tsx'
import { art } from './art.ts'

function StageBar() {
  const { f, team, t, l } = useDesk()
  const group = team.id === 'store-video' ? 'studio' : team.id === 'order-service' ? 'dev' : 'shop'
  const stages = f.plan.work
    ? workflows[f.plan.work.spec.profile].steps.map((s) => s.stage[l])
    : phases[group].map((p) => p[l])
  return (
    <div className="id-report-stages" aria-hidden="true">
      {stages.map((label, idx) => {
        const state =
          idx < t.stage || (idx === t.stage && t.status === 'done')
            ? 'done'
            : idx === t.stage
              ? 'current'
              : 'next'
        return (
          <span key={idx} data-stage-state={state}>
            <i>{state === 'done' ? <Icon name="check" size={9} /> : idx + 1}</i>
            {label}
          </span>
        )
      })}
    </div>
  )
}

function Evidence() {
  const { team, t, l, f, tr } = useDesk()
  const b = team.brief
  const checked = f.time >= team.approved
  const dev = team.id === 'order-service' && !f.plan.work
  const film = team.id === 'store-video'
  const timing = t.spans.find((s) => s.kind === 'work' || s.kind === 'check')!
  const started = f.time >= timing.start
  const diff = ORDER_SERVICE_DIFFS[t.slot % ORDER_SERVICE_DIFFS.length]
  return (
    <section className="id-proof">
      <h4>{tr('验收条件', 'Acceptance')}</h4>
      <p>
        <StatusMark status={checked ? 'done' : f.time >= team.review ? 'review' : 'ready'} />
        {b.rule[l]}
      </p>
      <p>
        {tr('核验方法', 'Evidence')} · {b.proof[l]}
      </p>
      {dev && started && diff && (
        <div className="id-diff">
          <code data-op="-">− {highlightCode(diff[0], diff[2])}</code>
          <code data-op="+">+ {highlightCode(diff[1], diff[2])}</code>
          {f.time >= team.review && (
            <code data-op="ok">
              {tr('连点回归', 'Double click')} · 2 {tr('次点击', 'clicks')} → 1 {tr('笔订单', 'order')}
            </code>
          )}
        </div>
      )}
      {film && started && (
        <div className="id-film">
          <img src={art[team.id]} alt="" />
          <div>
            <small>{tr('1080×1920 · 24 fps · 手机试播', '1080×1920 · 24 fps · Phone preview')}</small>
            <span>
              {tr('周末限定', 'This weekend')}
              <b>{tr('马克杯第二件半价', '50% off your second mug')}</b>
            </span>
          </div>
        </div>
      )}
      {f.plan.batch &&
        team.id === 'pick-wave' &&
        team.inputs.length === 2 &&
        team.inputs.every((r) => r.state === 'accepted') && (
          <div className="id-tally">
            <div className="id-tally-bar" aria-hidden="true">
              <i style={{ width: (100 * f.plan.batch.packed) / f.plan.batch.total + '%' }} />
              <i
                style={{
                  width: (100 * (f.plan.batch.reserved - f.plan.batch.packed)) / f.plan.batch.total + '%',
                }}
              />
            </div>
            <b>
              {num(f.plan.batch.packed)} / {num(f.plan.batch.total)}
            </b>
            {tr(' 笔同时满足有货且已付款', ' orders have stock and payment')}
            <p>
              {num(f.plan.batch.total - f.plan.batch.reserved)} {tr('笔缺货', 'out of stock')} ·{' '}
              {num(f.plan.batch.reserved - f.plan.batch.packed)} {tr('笔有货未付款', 'unpaid with stock')}
            </p>
          </div>
        )}
    </section>
  )
}

function Links({ dir }: { dir: 'up' | 'down' }) {
  const { f, t, l, tr, inspect } = useDesk()
  const list = t[dir].map((key) => f.byKey.get(key)!).filter(Boolean)
  if (!list.length) return null
  return (
    <section>
      <h4>{dir === 'up' ? tr('上游任务', 'Upstream') : tr('下一步交给', 'Downstream')}</h4>
      {list.map((a) => (
        <button className="id-report-link" key={a.key} onClick={() => inspect(a.key)}>
          <Avatar task={a} />
          <span>
            <b>
              {a.name[l]} · {a.label[l]}
            </b>
            <span>{nameOf(f.teams[a.team]!, l)}</span>
          </span>
          <StatusMark status={a.status} />
          <Icon name="right" size={14} />
        </button>
      ))}
    </section>
  )
}

function RouteEvidence() {
  const { t, l, f, tr, inspect, open } = useDesk()
  const routes = f.routes
    .filter((r) => [r.source, r.target, r.fixer].includes(t.key))
    .sort((a, b) => Number(b.file === t.duty?.file) - Number(a.file === t.duty?.file))
  if (!routes.length) return null
  const link = (item: TaskView) => <button onClick={() => inspect(item.key)}>{item.name[l]}</button>
  return (
    <section>
      <h4>{tr('交接凭证', 'Handoff evidence')}</h4>
      {routes.map((r) => {
        const issue = r.issue && r.repair <= f.time
        return (
          <div className="id-receipt" key={r.file}>
            <b>
              {r.name[l]} · {transitText[r.state][l]}
            </b>
            <div>
              {link(f.byKey.get(r.source)!)}
              <Icon name="arrow" size={14} />
              {link(f.byKey.get(r.target)!)}
              <code>{r.file}</code>
            </div>
            {r.current !== null && (
              <p>
                {tr('收到', 'Received')} {num(r.current)} · {tr('应有', 'Expected')} {num(r.expected)}
              </p>
            )}
            {issue && (
              <div className="id-receipt-fault" data-closed={r.accepted <= f.time}>
                {r.issue![l]} · {num(r.records)} / {num(r.expected)}
                <br />
                {link(f.byKey.get(r.fixer)!)} {r.correction![l]}
                {f.time >= r.verify && ' · ' + tr('已修正', 'Corrected')}
                {r.affectedOrder !== null && (
                  <button
                    className="id-order-link"
                    onClick={() => open('orders', { order: r.affectedOrder! })}
                  >
                    {tr('追踪订单', 'Trace order')} {String(r.affectedOrder).padStart(4, '0')}{' '}
                    <Icon name="right" size={14} />
                  </button>
                )}
              </div>
            )}
          </div>
        )
      })}
      {f.metrics.length > 0 && (
        <button className="id-order-link" onClick={() => open('orders')}>
          {tr('核对本批订单', 'Check the batch')}
          <Icon name="right" size={14} />
        </button>
      )}
    </section>
  )
}

export function Report() {
  const { l, f, t, tr, team } = useDesk()
  const b = team.brief
  const history = t.spans
    .flatMap((s) => [
      { at: s.start, done: false, desc: tr('开始', 'Started') + ' · ' + s.title[l] },
      { at: s.end, done: true, desc: tr('完成', 'Finished') + ' · ' + s.title[l] },
    ])
    .filter((e) => e.at <= f.time)
    .reverse()
  return (
    <div key={t.key} className="id-report" data-status={t.status}>
      <header>
        <small>
          {b.company[l]} / {b.title[l]} · {t.ticket}
        </small>
        <h2>{t.label[l]}</h2>
        <div>
          <Avatar task={t} size={32} />
          <b>{t.name[l]}</b>
          <StatusMark status={t.status} word />
          <span>{t.pc}%</span>
        </div>
        <div className="id-bar">
          <i style={{ width: t.pc + '%' }} />
        </div>
        <StageBar />
        {t.reason[l] !== t.label[l] && <p>{t.reason[l]}</p>}
        <p>
          <Icon name="file" size={14} />
          {t.output ? <strong>{t.output[l]}</strong> : <code>{t.duty?.file ?? t.file}</code>}
        </p>
      </header>
      {f.plan.work?.development && (
        <section className="id-dev-report">
          <h4>
            {tr('示例改动', 'Example change')} · {kinds[f.plan.work.development.intent].branch}
          </h4>
          <FileExample run={f.plan.work.development} />
          <CheckResult run={f.plan.work.development} />
        </section>
      )}
      <RouteEvidence />
      <Links dir="up" />
      <Links dir="down" />
      <Evidence />
      <section className="id-log">
        <h4>{tr('本轮工作记录', 'Activity this round')}</h4>
        {history.map((e) => (
          <p key={e.at + e.desc} data-done={e.done}>
            <i aria-hidden="true" />
            <time>{formatTime(e.at)}</time>
            <span>{e.desc}</span>
          </p>
        ))}
        {t.spans.every((s) => s.start > f.time) && <p>{tr('还未开始', 'No activity yet')}</p>}
      </section>
    </div>
  )
}
