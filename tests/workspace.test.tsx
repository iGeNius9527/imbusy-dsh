// @vitest-environment jsdom
import * as React from 'react'
import { act, cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ImbusyClientController, type ImbusyTheaterSnapshot } from '../src/client/controller.ts'
import { Workspace } from '../src/client/desk/Workspace.tsx'

const instances: ImbusyClientController[] = []
afterEach(() => {
  cleanup()
  for (const c of instances.splice(0)) c.dispose()
  window.localStorage.clear()
})

function setup(
  ctrl = new ImbusyClientController({ hostColorScheme: 'light' }),
  surface: 'main' | 'sidebar-right' = 'main',
) {
  const { source } = ctrl
  if (!instances.includes(ctrl)) instances.push(ctrl)
  function useTheater<T>(selector: (s: ImbusyTheaterSnapshot) => T) {
    return selector(React.useSyncExternalStore(source.subscribe, source.getSnapshot))
  }
  const expand = vi.fn()
  const result = render(
    <Workspace
      useTheater={useTheater}
      dispatch={(a) => ctrl.dispatch(a)}
      getInitialSnapshot={source.getSnapshot}
      attachViewer={() => () => {}}
      layoutSeed={() => 23}
      surface={surface}
      onOpenFullStudio={expand}
    />,
  )
  function find(selector: string) {
    const item = result.container.querySelector<HTMLElement>(selector)
    if (!item) throw Error('Missing element ' + selector)
    return item
  }
  const root = find('.id-desk')
  const key = (key: string, el: Element = root) => fireEvent.keyDown(el, { key })
  const click = (selector: string) => fireEvent.click(find(selector))
  const snap = () => source.getSnapshot().desk
  return { ctrl, find, click, key, snap, root, expand, unmount: result.unmount }
}

describe('Workspace in the DSH slot', () => {
  it('jumps to the duplicate, opens a report, traces the handoff and switches both ways without moving the clock', () => {
    const { root, click, snap, key, find } = setup()
    expect(root.querySelectorAll('.id-place')).toHaveLength(6)
    expect(root.querySelectorAll('.id-road')).toHaveLength(7)
    key(' ')
    click('.id-feed .id-tool')
    click('[data-cue=replay]')
    expect(snap().focus.name[0]).toBe('王涛')
    const at = snap().frame.time
    click('.id-focus-strip .is-primary')
    expect(find('.id-report').textContent).toContain('1,154 / 1,153')
    expect(find('.id-report').textContent).toContain('去掉重复回执')
    key('Escape')
    key('>')
    expect(snap().focus.name[0]).toBe('刘悦')
    const id = snap().focus.key
    key('b')
    expect(find('.id-card[aria-pressed=true]').dataset.key).toBe(id)
    key('u')
    expect(find('.id-node[aria-pressed=true]').dataset.key).toBe(id)
    expect(snap().frame.time).toBe(at)
  })

  it('offers five scenes and defaults to the software board, retaining an explicit mode override', () => {
    const { root, click, snap, key, find } = setup()
    key('e')
    expect(root.querySelectorAll('[data-scene]')).toHaveLength(5)
    click('[data-scene=software]')
    click('.id-picker .is-primary')
    expect(snap().mode).toBe('kanban')
    const dev = snap().frame.plan.teams[0]!
    const start = dev.author.spans.find((s) => s.kind === 'work')!.start
    fireEvent.change(find('input[type=range]'), { target: { value: String(start + 500) } })
    expect(find('.id-group').textContent).toContain('程浩')
    expect(find('.id-title-wrap').textContent).toContain('4 项任务')
    click('.id-group')
    expect(snap().focus.name[0]).toBe('程浩')
    key('e')
    key('ArrowLeft', find('.id-picker'))
    key('Enter', find('.id-picker'))
    expect(snap().mode).toBe('explore')
    expect(snap().focus.name[0]).toBe('程浩')
    expect(snap().frame.time).toBe(start + 500)
    key('Enter')
    expect(find('.id-diff').textContent).toContain('orders.find_or_create')
    expect(find('.id-diff [data-tok]').textContent).toBeTruthy()
    expect(find('.id-report-stages').children).toHaveLength(5)
    key('z')
    expect(root.querySelector('[role=dialog]')).toBeNull()
    expect(find('.id-solo-patch').textContent).toContain('orders.find_or_create')
    expect(root.querySelectorAll('.id-solo-code [data-tok]').length).toBeGreaterThan(0)
    key('e')
    click('[data-scene=simple]')
    key('ArrowLeft', find('.id-picker'))
    click('.id-picker .is-primary')
    expect(find('.id-studio-monitor').textContent).toContain('1080×1920')
    expect(root.querySelectorAll('.id-studio-tracks button')).toHaveLength(3)
    fireEvent.click(root.querySelectorAll<HTMLButtonElement>('.id-studio-tracks button')[1]!)
    expect(snap().focus.slot).toBe(1)
  })

  it('holds the shared playhead in search, respects IME composition and balances concurrent surfaces', () => {
    const { ctrl, key, snap, find, unmount } = setup()
    const dock = setup(ctrl, 'sidebar-right')
    dock.click('.id-tools .id-tool:last-child')
    expect(dock.expand).toHaveBeenCalledOnce()
    const time = snap().frame.time
    key('/')
    const input = find('input[type=search]')
    expect(document.activeElement).toBe(input)
    fireEvent.change(input, { target: { value: 'auth.ndj' } })
    expect(find('.id-search section').querySelectorAll('button')).toHaveLength(3)
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(ctrl.desk.held).toBe(true)
    act(() => ctrl.stepSimulation(100))
    expect(snap().frame.time).toBe(time)
    dock.key('e')
    key('Enter', input)
    expect(find('.id-report').textContent).toContain('auth.ndj')
    unmount()
    expect(ctrl.desk.held).toBe(true)
    dock.unmount()
    expect(ctrl.desk.held).toBe(false)
    act(() => ctrl.stepSimulation(100))
    expect(snap().frame.time).toBeGreaterThan(time)
  })

  it('opens a precise route with the keyboard and traces its actual order directly from the receipt', () => {
    const { key, find, click, ctrl } = setup()
    click('.id-feed .id-tool')
    click('[data-cue=replay]')
    const link = find('.id-road[data-link="auth.ndj"]')
    fireEvent.focus(link)
    expect(find('.id-map-tip').textContent).toContain('1,154 / 1,153')
    key('Enter', link)
    expect(find('.id-routes section[data-route-target=true]').textContent).toContain('付款回执')
    click('.id-routes [data-route-target=true] .id-order-link')
    expect(ctrl.desk.held).toBe(true)
    expect(find('.id-order-detail h2').textContent).toContain('0001')
    expect(find('.id-order-detail ol').children).toHaveLength(6)
    key('Escape')
    expect(ctrl.desk.held).toBe(false)
    key('z')
    click('.id-receipt-fault .id-order-link')
    expect(find('.id-order-detail h2').textContent).toContain('0001')
  })
  it('releases a cancelled seek even if the surface disappears before pointerup', () => {
    const { ctrl, find, unmount } = setup()
    const range = find('input[type=range]')
    fireEvent.pointerDown(range)
    expect(ctrl.desk.held).toBe(true)
    fireEvent.pointerCancel(range)
    expect(ctrl.desk.held).toBe(false)
    fireEvent.pointerDown(range)
    unmount()
    expect(ctrl.desk.held).toBe(false)
  })

  it('withholds packing decisions until both inputs are verified, then filters and paginates real rows of this batch', () => {
    const { click, find, key, ctrl } = setup()
    click('.id-metrics button:first-child')
    expect(ctrl.desk.held).toBe(true)
    expect(find('.id-orders tbody').textContent).toContain('待核对')
    expect(find('.id-orders .id-filter button:nth-child(2)').hasAttribute('disabled')).toBe(true)
    key('Escape')
    click('.id-feed .id-tool')
    click('[data-cue=join]')
    click('.id-round')
    click('.id-orders .id-filter button:nth-child(3)')
    expect(find('.id-orders .id-actions').textContent).toContain('114 笔')
    click('.id-orders .id-actions button:last-child')
    expect(find('.id-orders .id-actions').textContent).toContain('2 / 12')
    click('.id-orders .id-filter button:nth-child(2)')
    expect(find('.id-orders .id-actions').textContent).toContain('1,086 笔')
    const input = within(find('.id-orders')).getByLabelText('查订单尾号')
    fireEvent.change(input, { target: { value: '0001' } })
    expect(find('.id-orders tbody').querySelectorAll('tr')).toHaveLength(1)
    expect(find('.id-orders tbody').textContent).toContain('可打包')
    key('Escape', input)
    expect(ctrl.desk.held).toBe(false)
  })

  it('traces one order across all six stations with incident history and without exposing the final result too early', () => {
    const { click, find, key, ctrl } = setup()
    click('.id-feed .id-tool')
    click('[data-cue=rebuild]')
    click('.id-round')
    click('tr[data-order="1"] button')
    expect(find('.id-order-detail ol').children).toHaveLength(6)
    expect(find('.id-order-detail').textContent).toContain('两张回执 · 王涛已修正，刘悦已复核')
    expect(find('.id-order-detail').textContent).toContain('缺少单号')
    expect(find('.id-order-detail').textContent).not.toContain('买家已收到通知')
    click('.id-order-detail .id-tool')
    expect(document.activeElement).toBe(find('tr[data-order="1"] button'))
    // Another surface can change the shared scene while the modal is held.
    act(() => ctrl.dispatch({ kind: 'desk', action: { type: 'configure', config: { scene: 'software' } } }))
    expect(ctrl.desk.held).toBe(false)
    expect(find('.id-board').textContent).toContain('订单系统')
    key('r')
    expect(ctrl.desk.position().round).toBe(2)
  })
  it('keeps expanded panes local to one surface without changing the selected owner in the other', () => {
    const { ctrl, key, find, snap } = setup()
    const dock = setup(ctrl, 'sidebar-right')
    const owner = snap().focus.key
    key('U')
    expect(find('.id-explore').dataset.pane).toBe('world')
    expect(dock.find('.id-explore').dataset.pane).toBe('both')
    key('y')
    expect(find('.id-explore').dataset.pane).toBe('story')
    key('u')
    expect(find('.id-explore').dataset.pane).toBe('both')
    expect(dock.snap().focus.key).toBe(owner)
  })
  it('reaches a 144-ticket board from Settings and filters without deleting the other projects', () => {
    const { key, find, click, snap, root } = setup()
    key('s')
    fireEvent.click(within(find('.id-presets')).getByText('24'))
    click('.id-presets .is-primary')
    key('w')
    click('.id-all')
    expect(root.querySelectorAll('.id-card')).toHaveLength(144)
    click('.id-filter button:last-child')
    expect(root.querySelectorAll('.id-card')).toHaveLength(0)
    click('.id-feed .id-tool')
    click('[data-cue=release]')
    expect(root.querySelectorAll('.id-card')).toHaveLength(144)
    expect(find('.id-col[data-col="3"]').querySelectorAll('.id-card')).toHaveLength(144)
    expect(snap().frame.metrics.at(-1)?.value).toBe(1086)
    key('I')
    expect(root.lang).toBe('en')
    key('d')
    expect(root.dataset.tone).toBe('dark')
  })
})

describe('My work in the desktop renderer', () => {
  it('freezes while editing or reading, keeps the opened task state, moves over samples, and returns to demos', () => {
    const { key, find, ctrl, click, snap } = setup()
    const at = snap().frame.time
    key('L')
    expect(ctrl.desk.held).toBe(true)
    act(() => ctrl.stepSimulation(150))
    expect(snap().frame.time).toBe(at)
    expect(find('.id-setup').querySelectorAll('[data-profile]')).toHaveLength(7)
    click('.id-setup .is-primary')
    expect(ctrl.desk.held).toBe(false)
    act(() => ctrl.dispatch({ kind: 'desk', action: { type: 'seek', time: 38500 } }))
    expect(snap().frame.plan.scene.id).toBe('work')
    expect(find('.id-shift').textContent).toContain('小雨')
    key('b')
    expect(find('.id-batch-strip').textContent).toContain('已核对40')
    expect(find('.id-card[aria-pressed=true]').textContent).toContain('核对库存账')
    key('Enter')
    const cursor = find('.id-readings')
    expect(ctrl.desk.held).toBe(true)
    expect(find('.id-equation').textContent).toContain('40 + 80 + 0 = 120')
    key('Home', cursor)
    expect(find('.id-equation').textContent).toContain('0 + 0 + 120 = 120')
    expect(find('.id-read-task').textContent).toContain('00:38.50')
    key('ArrowDown', cursor)
    expect(find('.id-read-task').textContent).toContain('阿哲')
    key('End', cursor)
    expect(find('.id-step-time').textContent).toContain('00:38.50')
    key('ArrowLeft', cursor)
    expect(find('.id-step-time').textContent).toContain('00:37.99')
    key('Enter', cursor)
    expect(ctrl.desk.held).toBe(false)
    expect(snap().frame.time).toBe(38500)
    key(' ')
    key('Enter')
    key('Escape')
    act(() => ctrl.stepSimulation(100))
    expect(snap().frame.time).toBe(38500)
    key('e')
    click('[data-scene=simple]')
    click('.id-picker .is-primary')
    expect(snap().frame.plan.scene.id).toBe('simple')
    expect(snap().frame.plan.size).toBe(3)
  })
  it('pastes only a masked heading and keeps input, filenames and custom text out of host commands and automatic preferences', async () => {
    const { key, find, click, root, ctrl, snap } = setup()
    const calls: unknown[] = []
    ctrl.connectHostRpc({
      call: async (channel, endpoint, data) => {
        calls.push(data)
        return { ok: false, error: { message: 'offline', code: 'offline' } }
      },
    })
    click('.id-my-work')
    key('h', find('.id-setup'))
    fireEvent.paste(find('.id-private-head'), {
      clipboardData: { getData: () => '供应商,实收数量,PRIVATE_SOURCE\n投诉,PRIVATE_ROW' },
    })
    expect(find('.id-clue').textContent).toContain('入库')
    expect(find('[data-profile=receiving]').getAttribute('aria-pressed')).toBe('true')
    expect(root.textContent).not.toContain('PRIVATE')
    fireEvent.change(find('[data-field="v"]'), { target: { value: '88 托盘' } })
    fireEvent.blur(find('[data-field="v"]'))
    key('T', find('.id-setup'))
    fireEvent.change(find('textarea'), { target: { value: '# PRIVATE_TITLE\n查验\nPRIVATE_TASK\n上架' } })
    click('.id-setup .is-primary')
    click('.id-setup .is-primary')
    expect(snap().frame.plan.work?.spec).toMatchObject({
      title: 'PRIVATE_TITLE',
      profile: 'receiving',
      volume: 88,
      unit: '托盘',
    })
    key('b')
    key('I')
    key('r')
    expect(find('.id-board').textContent).toContain('PRIVATE_TASK')
    const detach = ctrl.attachViewer()
    detach()
    expect(JSON.stringify(calls)).toContain('work')
    expect(JSON.stringify(calls)).not.toMatch(/PRIVATE|托盘|receiving/)
    expect(JSON.stringify(localStorage)).not.toMatch(/PRIVATE|托盘|receiving/)
    key('z')
    expect(find('.id-report').textContent).not.toMatch(/tracking ID|快递单号|\.csv/)
    expect(find('.id-report').textContent).toContain('Arrival list')
    key('Escape')
    key('b')
    expect(snap().frame.plan.work?.spec.title).toBe('PRIVATE_TITLE')
  })
  it('validates before launch, keeps cancel non-destructive and saves or deletes one readable plan only with explicit confirmation', () => {
    const { click, key, root, find, snap } = setup()
    key('e')
    key('L', find('.id-picker'))
    click('[data-profile=support]')
    fireEvent.change(find('[data-field="v"]'), { target: { value: '0' } })
    click('.id-setup .is-primary')
    expect(find('[role=status]').textContent).toContain('99999')
    expect(snap().frame.plan.work).toBeUndefined()
    fireEvent.change(find('[data-field="v"]'), { target: { value: '16' } })
    fireEvent.change(find('[data-field="0"]'), { target: { value: '本班测试' } })
    const storage = 'dsh.imbusy.work.v1'
    key('s', find('.id-setup'))
    expect(find('.id-setup-footer').textContent).toContain('明文')
    expect(localStorage.getItem(storage)).toBeNull()
    key('Escape', find('.id-setup'))
    expect(root.querySelector('.id-setup')).not.toBeNull()
    key('s', find('.id-setup'))
    key('Enter', find('.id-setup'))
    expect(JSON.parse(localStorage.getItem(storage)!)).toMatchObject({
      spec: { title: '本班测试', profile: 'support', volume: 16 },
    })
    key('Escape')
    expect(snap().frame.plan.scene.id).toBe('rush')
    key('L')
    key('p', find('.id-setup'))
    expect((find('[data-field="0"]') as HTMLInputElement).value).toBe('本班测试')
    click('[title="删除已保存方案"]')
    click('.id-setup-footer .is-primary')
    expect(localStorage.getItem(storage)).toBeNull()
    click('.id-setup-footer .is-primary')
    expect(snap().frame.plan.scene.title[0]).toBe('本班测试')
  })
})
describe('Software in my work', () => {
  it('links the failure, owner, sample and handoff across both surfaces', () => {
    const { click, key, find, root, snap, ctrl } = setup()
    const dock = setup(ctrl, 'sidebar-right')
    key('L')
    click('[data-profile=software]')
    expect(root.querySelector('[data-field="v"]')).toBeNull()
    fireEvent.change(find('[data-select=stack]'), { target: { value: 'rust' } })
    key('ArrowRight', find('.id-setup'))
    expect((find('[data-select=intent]') as HTMLSelectElement).value).toBe('fix')
    expect((find('[data-field="2"]') as HTMLInputElement).value).toBe('修复重复写入')
    click('.id-setup-footer .is-primary')
    key(' ')
    expect(snap().mode).toBe('kanban')
    click('[data-jump="1"]')
    expect(find('.id-group').textContent).toContain('2 项')
    expect(snap().focus.name[0]).toBe('程浩')
    const position = snap().frame.time
    key('Enter')
    expect(find('.id-dev-report').textContent).toContain('cargo test import_retry')
    expect(find('.id-patch').dataset.file).toBe('src/import.rs')
    click('.id-versions [data-version=before]')
    expect(find('.id-patch-code').textContent).toContain('store.insert')
    expect(find('.id-patch-code').textContent).not.toContain('store.contains')
    click('.id-versions [data-version=after]')
    expect(find('.id-patch-code').textContent).toContain('Outcome::Skipped')
    expect(root.querySelector('.id-patch-code [data-op="-"]')).toBeNull()
    click('.id-versions [data-version=diff]')
    expect(root.querySelectorAll('.id-patch-code [data-op="+"]')).toHaveLength(4)
    expect(root.querySelector('.id-readings,.id-diff')).toBeNull()
    expect(find('.id-report').textContent).not.toContain('连点')
    key('Escape')
    dock.key('b')
    expect(find('.id-dev-world .id-patch').dataset.file).toBe('src/import.rs')
    expect(find('.id-dev-world .id-build-results').dataset.check).toBe('failed')
    expect(snap().frame.time).toBe(position)
    dock.click('[data-key="work/4"]')
    expect(find('.id-dev-world .id-patch').dataset.file).toBe('tests/import_retry.rs')
    expect(find('.id-dev-world .id-build-results').dataset.check).toBe('failed')
    click('[data-jump="2"]')
    expect(find('.id-build-results').dataset.check).toBe('retry')
    click('[data-jump="3"]')
    expect(find('.id-build-results').textContent).toContain('新增 0 行')
    expect(snap().focus.name[0]).toBe('陈雨')
    key('I')
    expect(dock.find('.id-build-results').textContent).toContain('0 new rows')
    key('w')
    click('[data-jump="4"]')
    expect(root.querySelectorAll('.id-card[data-status=done]')).toHaveLength(8)
    key('e')
    click('[data-scene=software]')
    click('.id-picker .is-primary')
    expect(snap().frame.plan.scene.id).toBe('software')
    expect(root.querySelector('.id-build-strip')).toBeNull()
  })
  it('receives only generic directory clues and never sends software settings to the host', async () => {
    const { ctrl, click, key, root, find, snap } = setup()
    const calls: unknown[] = []
    ctrl.connectHostRpc({
      call: async (channel, endpoint, data) => {
        calls.push(data)
        return { ok: false, error: { code: 'offline', message: 'offline' } }
      },
    })
    let seen = false
    const folder = {
      name: 'PRIVATE_REPO',
      isDirectory: true,
      createReader() {
        return {
          readEntries(done: (v: object[]) => void) {
            const files = seen ? [] : ['.git', 'tests', 'src', 'package.json', 'PRIVATE_PRODUCT']
            seen = true
            done(files.map((name) => ({ name, isFile: true })))
          },
        }
      },
    }
    click('.id-my-work')
    await act(async () => {
      fireEvent.drop(find('.id-setup'), {
        dataTransfer: { items: [{ kind: 'file', webkitGetAsEntry: () => folder }], files: [] },
      })
    })
    expect(find('.id-clue').textContent).toContain('Web')
    fireEvent.change(find('[data-select=stack]'), { target: { value: 'rust' } })
    expect(root.querySelector('.id-clue')).toBeNull()
    key('r', find('.id-setup'))
    expect((find('[data-select=stack]') as HTMLSelectElement).value).toBe('web')
    expect(find('[data-profile=software]').getAttribute('aria-pressed')).toBe('true')
    expect(root.innerHTML).not.toMatch(/PRIVATE|package\.json/)
    fireEvent.change(find('[data-select=intent]'), { target: { value: 'refactor' } })
    key('s', find('.id-setup'))
    expect(localStorage.getItem('dsh.imbusy.work.v1')).toBeNull()
    key('Enter', find('.id-setup'))
    const saved = localStorage.getItem('dsh.imbusy.work.v1')!
    expect(JSON.parse(saved).spec.software).toEqual({ stack: 'web', intent: 'refactor' })
    expect(saved).not.toMatch(/PRIVATE|package\.json|\.git|tests|clues|branch|path|alias|command/)
    click('[data-profile=office]')
    key('p', find('.id-setup'))
    click('.id-setup-footer .is-primary')
    expect(snap().frame.plan.work?.spec.software).toEqual({ stack: 'web', intent: 'refactor' })
    key('b')
    key('r')
    expect(JSON.stringify(calls)).not.toMatch(/PRIVATE|refactor|web-console|\.git|package\.json/)
    key('L')
    click('[data-profile=warehouse]')
    click('.id-setup-footer .is-primary')
    expect(snap().frame.plan.work?.development).toBeUndefined()
    key('Enter')
    expect(root.querySelector('.id-readings')).not.toBeNull()
  })
})
