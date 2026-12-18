import { describe, expect, it } from 'vitest'
import { makeBatch } from '../src/core/desk/batch.ts'
import { artifact, briefs, ids, scenes, type SceneId } from '../src/core/desk/catalog.ts'
import { frameAt, lane, search } from '../src/core/desk/frame.ts'
import { planRound } from '../src/core/desk/plan.ts'
import { DeskModel } from '../src/client/desk/model.ts'

describe('Desk scenes and synchronization', () => {
  it('keeps stable people, artifacts and actual business tasks in both languages', () => {
    expect(ids.map((id) => [scenes[id].teams.length, scenes[id].size])).toEqual([
      [1, 3],
      [1, 8],
      [3, 5],
      [2, 5],
      [6, 8],
    ])
    for (const id of scenes.rush.teams.concat(['order-service', 'store-video'])) {
      const brief = briefs[id]
      expect(brief.people).toHaveLength(24)
      for (const column of [0, 1, 2, 3])
        expect(new Set(brief.people.map((p) => p[column])).size, id + ' column ' + column).toBe(24)
      expect(new Set(brief.people.map((_, i) => artifact(id, i))).size).toBe(24)
    }
    expect(briefs['order-service'].people[1]!.slice(0, 3)).toEqual(['程浩', 'Leo', '修复重复下单'])
  })
  it('replays the reference cohort and rotates duplicate, rebuild and clean batches', () => {
    expect(makeBatch(42, 1)).toMatchObject({
      reserved: 1130,
      paid: 1153,
      packed: 1086,
      missing: true,
      duplicate: true,
    })
    for (const seed of [0, 1, 42, 5678]) {
      const patterns = new Set<string>()
      for (let round = 1; round <= 8; round++) {
        const b = makeBatch(seed, round)
        expect(b.packed).toBeLessThanOrEqual(Math.min(b.paid, b.reserved))
        expect(b.packed).toBeGreaterThanOrEqual(b.reserved + b.paid - b.total)
        patterns.add(String(b.duplicate) + String(b.missing))
        if (round % 4 === 0) {
          expect(patterns.size).toBe(4)
          patterns.clear()
        }
      }
    }
  })
  for (const id of ids)
    it(id + ' schedules 1…24 per team with no double assignment, early release or broken trace', () => {
      for (let size = 1; size <= 24; size++)
        for (const round of [1, 2, 3, 4]) {
          const p = planRound(id, round, size)
          const done = frameAt(p, p.release)
          if (
            done.byKey.size !== size * p.teams.length ||
            !done.teams.every((t) => t.status === 'done' && t.pc === 100 && t.done === size)
          )
            throw Error(id + ' release ' + size)
          for (const t of p.teams) {
            if (t.review >= t.approved || t.inputs.some((r) => r.accepted > t.review))
              throw Error('early review')
            for (const a of t.tasks) {
              for (const [i, s] of a.spans.entries()) {
                if (s.end <= s.start || (i && s.start < a.spans[i - 1]!.end))
                  throw Error('overlap ' + id + ' ' + size + ' ' + a.key + ' ' + JSON.stringify(a.spans))
              }
              if (a.before.some((k) => !p.byKey.get(k)?.after.includes(a.key)))
                throw Error('broken dependency')
              if (a.after.some((k) => !p.byKey.get(k)?.before.includes(a.key)))
                throw Error('broken back link')
            }
          }
          for (const d of p.routes) {
            if (d.sent !== p.teams[d.from]!.approved || d.arrival - d.sent !== 3000)
              throw Error('unapproved shipment')
            const waiting = frameAt(p, d.accepted - 1)
            if (
              waiting.teams[d.to]!.pc >= 100 ||
              waiting.routes.some((r) => r.from === d.to && r.state !== 'pending')
            )
              throw Error('merge before valid inputs')
            if (waiting.routes.find((r) => r.file === d.file)!.state === 'accepted')
              throw Error('early receipt')
          }
        }
    })
  it('only counts a unique eligible order once and traces both first-attempt inconsistencies to it', () => {
    for (let round = 1; round <= 8; round++) {
      const b = makeBatch(42, round)
      const receipts = b.manifests['auth.ndj']
      const tracking = b.manifests['track.csv']
      const parcels = b.manifests['packed.csv']
      expect(receipts.received.length).toBe(b.paid + Number(b.duplicate))
      expect(new Set(receipts.received).size).toBe(b.paid)
      expect(tracking.received.length).toBe(b.packed - Number(b.missing))
      expect(tracking.expected).toEqual(parcels.received)
      expect(parcels.received).toEqual(b.orders.filter((order) => order.held && order.paid).map((o) => o.id))
      if (b.duplicate) expect(receipts.received.filter((id) => id === receipts.affectedOrder)).toHaveLength(2)
      if (b.missing) expect(tracking.received).not.toContain(tracking.affectedOrder)
      if (b.missing && b.duplicate) expect(receipts.affectedOrder).toBe(tracking.affectedOrder)
    }
  })
  it('shows real order intersections and an auditable fault, including the three participants', () => {
    const p = planRound('rush')
    const fault = frameAt(p, p.events.find((e) => e.kind === 'replay')!.time + 50)
    const repair = fault.routes.find((d) => d.file === 'auth.ndj')!
    expect(fault.metrics.map((m) => m.value)).toEqual([1200, 1130, null, null, null, null])
    expect(repair).toMatchObject({ current: 1154, expected: 1153, state: 'repair' })
    expect(
      search(fault, 'auth.ndj', 0)
        .map((t) => t.name[0])
        .sort(),
    ).toEqual(['李航', '王涛', '刘悦'].sort())
    expect(fault.byKey.get(repair.fixer)!.down).toContain(repair.target)
    expect(fault.byKey.get(repair.target)!.up).toContain(repair.fixer)
    expect(fault.active.name[0]).toBe('王涛')
    const verified = frameAt(p, repair.accepted)
    expect(verified.metrics.map((m) => m.value)).toEqual([1200, 1130, 1153, null, null, null])
    const rebuild = frameAt(p, p.events.find((e) => e.kind === 'rebuild')!.time)
    expect(rebuild.metrics.map((m) => m.value)).toEqual([1200, 1130, 1153, 1086, null, null])
    expect(rebuild.routes.find((r) => r.file === 'track.csv')).toMatchObject({
      current: 1085,
      expected: 1086,
      state: 'repair',
    })
    expect(frameAt(p, p.release).metrics.map((m) => m.value)).toEqual([1200, 1130, 1153, 1086, 1086, 1086])
  })
  it('keeps the same ticket while the author supplies evidence and the reviewer rechecks', () => {
    const p = planRound('software')
    const team = p.teams[0]!
    const change = p.events.find((e) => e.kind === 'changes')!
    const author = team.author.key
    const revision = frameAt(p, change.time + 1)
    expect(revision.byKey.get(author)!.status).toBe('fix')
    expect(revision.byKey.get(author)!.down[0]).toBe(team.reviewer.key)
    expect(revision.byKey.get(team.reviewer.key)!.status).toBe('blocked')
    expect(frameAt(p, team.approved - 1).byKey.get(team.reviewer.key)!.duty?.kind).toBe('recheck')
    expect(frameAt(p, team.approved).byKey.get(author)!.ticket).toBe(revision.byKey.get(author)!.ticket)
    expect(planRound('software', 1, 1).events.some((e) => e.kind === 'changes')).toBe(false)
  })
  it('does not invent deliveries in the independent shop example', () => {
    const p = planRound('parallel')
    expect(p.routes).toEqual([])
    expect(
      p.teams.every((t) => t.tasks.every((a) => a.before.every((k) => p.byKey.get(k)!.team === a.team))),
    ).toBe(true)
  })
  it('preserves selection, lane counts, all receipts and time when switching mode at every cue', () => {
    for (const id of ids) {
      const model = new DeskModel()
      model.dispatch({ type: 'configure', config: { scene: id, size: 24 } })
      const plan = model.snapshot().frame.plan
      for (const cue of plan.events) {
        model.dispatch({ type: 'seek', time: cue.time })
        model.dispatch({ type: 'choose', key: cue.key })
        const a = model.snapshot()
        model.dispatch({ type: 'configure', config: { mode: a.mode === 'kanban' ? 'explore' : 'kanban' } })
        const b = model.snapshot()
        expect(b.frame.time).toBe(a.frame.time)
        expect(b.focus).toEqual(a.focus)
        expect(b.frame.routes).toEqual(a.frame.routes)
        for (const tm of b.frame.teams) {
          const keys = [0, 1, 2, 3].flatMap((i) =>
            tm.tasks.filter((t) => lane[t.status] === i).map((t) => t.key),
          )
          expect(new Set(keys).size).toBe(24)
        }
      }
    }
  })
  it('stops touring on manual selection, balances search holds, and advances rounds without resetting mode', () => {
    const model = new DeskModel()
    model.dispatch({ type: 'tour' })
    model.tick(9800)
    const selected = model.snapshot().focus
    model.dispatch({ type: 'choose', key: selected.key })
    model.dispatch({ type: 'hold', hold: true })
    const position = model.position()
    model.tick(9500)
    expect(model.position()).toEqual(position)
    model.dispatch({ type: 'hold', hold: false })
    model.tick(9500)
    expect(model.snapshot().focus.key).toBe(selected.key)
    const mode = model.snapshot().mode
    model.tick(model.snapshot().frame.plan.duration - model.position().time)
    expect(model.position()).toEqual({ time: 0, round: 2 })
    expect(model.snapshot().mode).toBe(mode)
  })
})
