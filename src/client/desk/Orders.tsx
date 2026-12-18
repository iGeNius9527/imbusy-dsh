import { useEffect, useRef, useState } from 'react'
import type { DemoOrder } from '../../core/desk/batch.ts'
import { briefs } from '../../core/desk/catalog.ts'
import { transitText } from '../../core/desk/frame.ts'
import { art } from './art.ts'
import { formatTime, Icon, num, StatusMark, Tool, useDesk } from './parts.tsx'

const id = (n: number) => String(n).padStart(4, '0')

function OrderPath({ order, back }: { order: DemoOrder; back: () => void }) {
  const { f, tr, l, inspect } = useDesk()
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => {
    top.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [])
  const stock = f.metrics[1]?.value != null
  const paid = f.metrics[2]?.value != null
  const eligible = order.held && order.paid
  const decision = stock && paid
  const at = f.routes.find((r) => r.file === 'auth.ndj')!
  const track = f.routes.find((r) => r.file === 'track.csv')!
  const holds = f.routes.find((r) => r.file === 'holds.csv')!
  const stamps = [0, holds.accepted, at.accepted, f.teams[3]!.approved, track.accepted, f.plan.release]
  return (
    <div ref={top} className="id-order-detail">
      <Tool icon="back" title={tr('返回订单列表', 'Back to orders')} onClick={back}>
        {tr('订单列表', 'All orders')}
      </Tool>
      <div>
        <h2>
          {tr('模拟订单', 'Demo order')} {id(order.id)}
        </h2>
        <span>{tr('第 ' + f.plan.round + ' 批', 'Batch ' + f.plan.round)}</span>
      </div>
      <p>
        {!decision
          ? tr('等待库存与付款核对', 'Waiting for stock and payment checks')
          : !eligible
            ? tr('暂缓发货，未同时满足有货和已付款', 'On hold. This order needs both stock and payment.')
            : f.released
              ? tr('包裹已揽收，买家已收到通知', 'Collected and buyer notified.')
              : tr('备货、付款均已通过', 'Both stock and payment verified.')}
      </p>
      <ol>
        {f.teams.map((team, i) => {
          const receipt = i === 1 ? holds : i === 2 ? at : i === 4 ? track : null
          const issue = receipt?.affectedOrder === order.id && receipt.repair <= f.time ? receipt : null
          const repairing = !!issue && f.time < issue.accepted
          const ready = f.time >= stamps[i]!
          const skipped = i >= 3 && decision && !eligible
          const failed = ready && ((i === 1 && !order.held) || (i === 2 && !order.paid))
          const outcome = [
            tr('订单已登记', 'Order recorded'),
            order.held ? tr('已锁定库存', 'Stock reserved') : tr('缺货', 'Out of stock'),
            order.paid ? tr('已确认一笔付款', 'One payment verified') : tr('未付款', 'Unpaid'),
            tr('包裹已封箱', 'Parcel packed'),
            tr('快递单号已核对', 'Tracking verified'),
            tr('已发送发货通知', 'Notice sent'),
          ][i]
          const status = skipped ? 'ready' : failed ? 'blocked' : repairing ? 'fix' : ready ? 'done' : 'wait'
          const owner = repairing
            ? f.byKey.get(issue!.state === 'verify' ? issue!.target : issue!.fixer)!
            : f.byKey.get(receipt?.source ?? team.reviewer.key)!
          return (
            <li key={team.id} data-status={status}>
              <img src={art[team.id]} alt="" />
              <div>
                <h4>
                  {briefs[team.id].title[l]} <time>{ready && !skipped ? formatTime(stamps[i]!) : ''}</time>
                </h4>
                <span>
                  <StatusMark status={status} />
                  {skipped
                    ? tr('暂不执行', 'Skipped')
                    : ready
                      ? outcome
                      : repairing
                        ? transitText[issue!.state][l]
                        : tr('待核对', 'Pending')}
                </span>
                {issue && (
                  <p>
                    {issue.file === 'auth.ndj'
                      ? tr('两张回执', 'Duplicate receipts')
                      : tr('缺少单号', 'Missing tracking ID')}{' '}
                    · {f.byKey.get(issue.fixer)!.name[l]}
                    {f.time < issue.resend
                      ? tr('正在处理', ' investigating')
                      : f.time < issue.verify
                        ? tr('正在补发', ' resending')
                        : tr('已修正', ' corrected')}
                    {ready &&
                      tr(
                        '，' + f.byKey.get(issue.target)!.name[0] + '已复核',
                        ', verified by ' + f.byKey.get(issue.target)!.name[1],
                      )}
                  </p>
                )}
              </div>
              {!skipped && (
                <button onClick={() => inspect(owner.key)}>
                  {owner.name[l]}
                  <Icon name="right" size={14} />
                </button>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

// Keep the example inspectable without showing any real customer data.
// The renderer only sees a decision when the corresponding input is verified.
export function Orders({ order }: { order?: number } = {}) {
  const { tr, f, l, open } = useDesk()
  const [filter, choose] = useState<'all' | 'match' | 'hold'>('all')
  const [page, seek] = useState(0)
  const [query, set] = useState('')
  const batch = f.plan.batch!
  const stock = f.metrics[1]?.value != null
  const paid = f.metrics[2]?.value != null
  const packed = f.metrics[3]?.value != null
  const tracked = f.metrics[4]?.value != null
  const notified = f.metrics[5]?.value != null
  const ready = stock && paid
  const fault = f.routes.find((d) => d.issue && d.repair <= f.time && d.accepted > f.time)
  const [selected, select] = useState<DemoOrder | null>(
    () => batch.orders.find((o) => o.id === order) ?? null,
  )
  const lastSelected = useRef<number | null>(order ?? null)
  const table = useRef<HTMLTableElement>(null)
  useEffect(() => {
    if (!selected && lastSelected.current)
      table.current
        ?.querySelector<HTMLButtonElement>('[data-order="' + lastSelected.current + '"] button')
        ?.focus()
  }, [selected])
  if (selected) return <OrderPath order={selected} back={() => select(null)} />
  const rows = batch.orders.filter(
    (o) => id(o.id).includes(query) && (filter === 'all' || (filter === 'match') === (o.held && o.paid)),
  )
  const last = Math.max(0, Math.ceil(rows.length / 10) - 1)
  function flag(seen: boolean, yes: boolean) {
    if (!seen) return <span>{tr('待核对', 'Pending')}</span>
    return <span data-valid={yes}>{yes ? tr('通过', 'Yes') : tr('未通过', 'No')}</span>
  }
  return (
    <div className="id-orders">
      <p>
        {tr('第 ' + f.plan.round + ' 批', 'Batch ' + f.plan.round)} · {num(batch.total)}{' '}
        {tr(
          '笔模拟订单，库存和付款都通过才能打包。',
          'simulated orders. Packing requires both stock and payment.',
        )}
      </p>
      {ready && (
        <div className="id-order-meter" aria-hidden="true">
          <div className="id-order-meter-bar">
            <i style={{ width: (100 * batch.packed) / batch.total + '%' }} />
            <i style={{ width: (100 * (batch.reserved - batch.packed)) / batch.total + '%' }} />
          </div>
          <div className="id-order-meter-legend">
            <span data-tone="ok">
              {tr('有货且已付', 'Stock & paid')} <b>{num(batch.packed)}</b>
            </span>
            <span data-tone="warn">
              {tr('仅满足一项', 'One check only')}{' '}
              <b>{num(batch.reserved + batch.paid - 2 * batch.packed)}</b>
            </span>
            <span>
              {tr('均未通过', 'Neither')}{' '}
              <b>{num(batch.total - (batch.reserved + batch.paid - batch.packed))}</b>
            </span>
          </div>
        </div>
      )}
      {fault && (
        <button className="id-order-link" onClick={() => open('routes', { route: fault.file })}>
          <Icon name="alert" size={15} />
          {fault.issue?.[l]} · {num(fault.records)} / {num(fault.expected)} <Icon name="right" size={14} />
        </button>
      )}
      <div className="id-query">
        <div className="id-filter">
          {(['all', 'match', 'hold'] as const).map((key, i) => (
            <button
              key={key}
              aria-pressed={key === filter}
              disabled={i > 0 && !ready}
              onClick={() => {
                choose(key)
                seek(0)
              }}
            >
              {[tr('全部', 'All'), tr('可打包', 'Matched'), tr('暂缓', 'Held')][i]}
              <small>
                {num(
                  key === 'all'
                    ? batch.total
                    : ready
                      ? key === 'match'
                        ? batch.packed
                        : batch.total - batch.packed
                      : null,
                )}
              </small>
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label={tr('查订单尾号', 'Order number')}
          placeholder={tr('查订单尾号', 'Order number')}
          value={query}
          maxLength={4}
          onChange={(e) => {
            set(e.target.value.trim())
            seek(0)
          }}
        />
      </div>
      <table ref={table}>
        <thead>
          <tr>
            <th>{tr('订单尾号', 'Order')}</th>
            <th>{tr('备货', 'Stock')}</th>
            <th>{tr('付款', 'Payment')}</th>
            <th>{tr('处理结果', 'Outcome')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(page * 10, page * 10 + 10).map((o) => {
            const valid = o.held && o.paid
            const disputed = fault && o.id === fault.affectedOrder
            const outcome = disputed
              ? fault.name[l] + tr('异常', ' issue')
              : !ready
                ? tr('等清单', 'Awaiting input')
                : !valid
                  ? !o.held
                    ? tr('缺货', 'No stock')
                    : tr('未付款', 'Unpaid')
                  : notified
                    ? tr('已通知', 'Notified')
                    : tracked
                      ? tr('已揽件', 'Collected')
                      : packed
                        ? tr('已打包', 'Packed')
                        : tr('可打包', 'Matched')
            return (
              <tr
                key={o.id}
                data-order={o.id}
                onClick={() => {
                  lastSelected.current = o.id
                  select(o)
                }}
              >
                <td>
                  <button title={tr('查看订单流转', 'Trace order')}>
                    <span>{id(o.id)}</span>
                    <Icon name="right" size={12} />
                  </button>
                </td>
                <td>{flag(stock, o.held)}</td>
                <td>{flag(paid, o.paid)}</td>
                <td data-error={!!disputed}>{outcome}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!rows.length && <p>{tr('没有匹配的订单', 'No matching orders')}</p>}
      <div className="id-actions">
        <span>
          {num(rows.length)} {tr('笔', 'orders')}
        </span>
        <Tool
          icon="left"
          title={tr('上一页', 'Previous page')}
          disabled={page === 0}
          onClick={() => seek(page - 1)}
        />
        <b>
          {page + 1} / {last + 1}
        </b>
        <Tool
          icon="right"
          title={tr('下一页', 'Next page')}
          disabled={page === last}
          onClick={() => seek(page + 1)}
        />
      </div>
    </div>
  )
}
