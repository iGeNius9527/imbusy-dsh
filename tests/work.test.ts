import { describe, it, expect } from 'vitest'
import { readings, readShift, planShift } from '../src/core/desk/shift.ts'
import {
  parseChecklist,
  parseVolume,
  preset,
  validateWork,
  recognizeHeader,
  validateSaved,
} from '../src/core/desk/work.ts'
import { workflows, profiles } from '../src/core/desk/workflows.ts'
import { frameAt, search } from '../src/core/desk/frame.ts'
import { DeskModel } from '../src/client/desk/model.ts'
import { decodeHeading, fromNames } from '../src/client/desk/sources.ts'

describe('Local work vocabulary and imports', () => {
  it('matches the six presets, preserving both localized versions of each role and deliverable', () => {
    const shiftProfiles = profiles.filter((key) => key !== 'software')
    expect(shiftProfiles.map((key) => workflows[key].volume)).toEqual([120, 80, 160, 60, 48, 32])
    for (const id of shiftProfiles) {
      const flow = workflows[id]
      const plan = planShift(preset(id))
      expect(plan.teams[0]!.brief).toMatchObject({
        title: flow.name,
        goal: flow.goal,
        rule: flow.rule,
        proof: flow.proof,
      })
      expect(plan.teams[0]!.tasks.map((t) => t.title)).toEqual(flow.steps.map((s) => s.title))
      expect(plan.teams[0]!.tasks.map((t) => t.output)).toEqual(flow.steps.map((s) => s.output))
      expect(plan.batch).toBeUndefined()
      expect(search(frameAt(plan, 0), flow.steps[3].output[1], 1).length).toBeGreaterThan(0)
    }
  })
  it('uses only the first line, handles camel case and ties, and never returns pasted values', () => {
    for (const [value, expected] of [
      ['bin,physicalCount,privateXY\r\narrivalDate,receivedQty,supplier', 'warehouse'],
      ['到货日期,采购单,供应商,实收数量', 'receiving'],
      ['buyer,orderID,shippingLabel,carrier,parcel', 'packing'],
      ['客户,下单时间,销售额', 'sales'],
      ['投诉,解决时间,满意度', 'support'],
      ['bingo preordered', 'office'],
      ['ticket inbound', 'office'],
      ['followUp,helpdesk,privateXY', 'support'],
    ]) {
      const match = recognizeHeader(value!)
      expect(match.profile).toBe(expected)
      expect(JSON.stringify(match)).not.toContain('privateXY')
    }
    expect(() => recognizeHeader('中'.repeat(11000))).toThrow('length')
    expect(recognizeHeader('库存\n' + 'x'.repeat(50000)).profile).toBe('warehouse')
    const names = [
      '~$到货.xlsx',
      '.销售合同.csv',
      'supportTicket.txt',
      ...Array(253).fill('none.txt'),
      'arrivalDate_inbound_supplier.csv',
    ]
    expect(fromNames('privateXY', names).profile).toBe('support')
    expect(fromNames('盘点表', []).profile).toBe('warehouse')
    expect(fromNames('privateXY', Array(200).fill('order.csv').concat('packing.csv')).profile).toBe('packing')
  })
  it('respects UTF-16 code units including low byte 0x0A, CR-only headers and legacy Chinese files', () => {
    const value = '上架,采购单\r投诉'
    const le = Buffer.from('\uFEFF' + value, 'utf16le')
    expect(decodeHeading(le)).toBe('上架,采购单')
    expect(decodeHeading(le.swap16())).toBe('上架,采购单')
    expect(decodeHeading(Uint8Array.from([0xbf, 0xe2, 0xb4, 0xe6, 13, 10]))).toBe('库存')
    expect(decodeHeading(new TextEncoder().encode('followUp\r\n库存'))).toBe('followUp')
  })
  it('validates batch quantities, units, label widths, unsafe directional controls and Markdown lists', () => {
    expect(parseVolume('80 箱')).toMatchObject({ volume: 80, unit: '箱' })
    expect(parseVolume('200件')).toMatchObject({ volume: 200, unit: '件' })
    expect(parseVolume('99999', 'bins')).toMatchObject({ volume: 99999, unit: 'bins' })
    for (const raw of ['0', '-1', '1.2', '100000', '4abcdefghiJK', '8 abc/def', '8六个字会超宽'])
      expect(() => parseVolume(raw)).toThrow()
    expect(parseChecklist('\uFEFF# 下午发货\n\n- [x] 拣货\r\n* [ ] 包装\r+ 交运')).toEqual({
      title: '下午发货',
      tasks: ['拣货', '包装', '交运'],
    })
    for (const raw of [
      '# 标题',
      'a\n# b',
      'a\n'.repeat(25),
      'x'.repeat(73),
      'a\u202Eb',
      'text\tbreak',
      'a\u0000',
      'a'.repeat(33000),
    ])
      expect(() => parseChecklist(raw)).toThrow()
    expect(() => validateWork({ ...preset('office'), tasks: Array(24).fill(null) })).toThrow()
    expect(() => validateSaved({ spec: preset('sales'), mode: 'bad' })).toThrow()
    expect(validateWork({ ...preset('sales'), path: 'privateXY' })).not.toHaveProperty('path')
  })
})
describe('Batch accounting', () => {
  it('reproduces 120 × 34% and retains a single reading per second across seeks and retries', () => {
    const plan = planShift(preset('warehouse'))
    const point = readShift(plan.work, 38500)
    expect(point).toEqual({
      time: 38500,
      total: 120,
      logged: 120,
      checked: 40,
      logPct: 100,
      checkPct: 34,
      pending: 80,
      untouched: 0,
    })
    expect(plan.work.owners.map((t) => t.name[0])).toEqual(['小周', '小雨'])
    expect(frameAt(plan, 38500).active.pc).toBe(34)
    const retry = plan.events.find((e) => e.kind === 'changes')!.time + 250
    expect(frameAt(plan, retry).active.status).toBe('fix')
    expect(readShift(plan.work, retry)).toMatchObject({ logged: 120, checked: 120 })
    expect(readings(plan.work, 0)).toHaveLength(1)
    const history = readings(plan.work, plan.duration - 1)
    expect(history).toHaveLength(90)
    expect(new Set(history.map((p) => Math.floor(p.time / 1000))).size).toBe(90)
    expect(history.at(-1)!.time).toBe(plan.duration - 1)
  })
  it('preserves all 1–24 checklist lengths, exact grouping, dependency barriers and both owner roles', () => {
    for (let size = 1; size <= 24; size++) {
      const plan = planShift(
        {
          ...preset('support'),
          volume: 99999,
          tasks: Array.from({ length: size }, (_, i) => 'Item ' + (i + 1)),
        },
        size,
      )
      const team = plan.teams[0]!
      expect(team.tasks).toEqual(team.rows.flat())
      expect(team.rows).toHaveLength(Math.min(size, 5))
      if (size > 5)
        expect(team.rows.map((row) => row.length)).toEqual([
          1,
          Math.ceil((size - 2) / 3),
          Math.ceil((2 * (size - 2)) / 3) - Math.ceil((size - 2) / 3),
          Math.floor((size - 2) / 3),
          1,
        ])
      for (const t of team.tasks) {
        for (const prev of t.before)
          expect(plan.byKey.get(prev)!.spans[0]!.end).toBeLessThanOrEqual(t.spans[0]!.start)
        for (let j = 1; j < t.spans.length; j++)
          expect(t.spans[j]!.start).toBeGreaterThanOrEqual(t.spans[j - 1]!.end)
      }
      let last = readShift(plan.work, 0)
      for (let time = 0; time < plan.duration; time += 813) {
        const p = readShift(plan.work, time)
        expect(p.checked + p.pending + p.untouched).toBe(99999)
        expect(
          p.checked <= p.logged &&
            p.checked >= last.checked &&
            p.logged >= last.logged &&
            p.logged <= p.total,
        ).toBe(true)
        last = p
      }
      expect(last.checked).toBe(99999)
      expect(frameAt(plan, plan.release).teams[0]!.pc).toBe(100)
    }
  })
  it('keeps batches private and stable across modes, restarts, host seek, automatic rollover and a return to demos', () => {
    const model = new DeskModel()
    const spec = { ...preset('sales'), title: 'privateXY', unit: '件', tasks: ['A', 'B', 'C'] }
    model.dispatch({ type: 'start-work', spec, mode: 'kanban' })
    model.tick(18000)
    model.dispatch({ type: 'choose', key: 'work/1' })
    model.dispatch({ type: 'configure', config: { mode: 'explore' } })
    expect(model.snapshot().focus.key).toBe('work/1')
    expect(model.position().time).toBe(18000)
    expect(model.config()).toEqual({ scene: 'work', size: 3, mode: 'explore', classic: false })
    model.configure({ size: 9 })
    expect(model.total).toBe(3)
    model.tick(model.snapshot().frame.plan.duration - 18000)
    expect(model.position()).toEqual({ time: 0, round: 2 })
    expect(readShift(model.snapshot().frame.plan.work!, 0).checked).toBe(0)
    model.restore({ time: 1200, round: 4 })
    expect(model.snapshot().frame.plan.work!.spec).toMatchObject(spec)
    model.dispatch({ type: 'restart' })
    expect(model.position()).toEqual({ time: 0, round: 1 })
    model.dispatch({ type: 'configure', config: { scene: 'simple' } })
    expect(model.snapshot().frame.plan.work).toBeUndefined()
    expect(model.snapshot().frame.plan.scene.title[0]).toBe('店铺促销短片')
  })
})
