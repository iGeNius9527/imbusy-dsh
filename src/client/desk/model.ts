import {
  clipSize,
  ids,
  isScene,
  scenes,
  type Lang,
  type Mode,
  type SceneId,
} from '../../core/desk/catalog.ts'
import { frameAt, lane, matches, type Filter, type Frame, type TaskView } from '../../core/desk/frame.ts'
import { planRound, type Cue, type Plan } from '../../core/desk/plan.ts'
import type { WorkSpec } from '../../core/desk/work.ts'
import { planShift } from '../../core/desk/shift.ts'
import type { DeskConfig, DeskPosition } from '../../types.ts'

export interface DeskSnapshot {
  frame: Frame
  mode: Mode
  classic: boolean
  lang: Lang | null
  focus: TaskView
  pinned: boolean
  allProjects: boolean
  filter: Filter
  tour: boolean
  showcase: boolean
}
export type DeskAction =
  | { type: 'start-work'; spec: WorkSpec; mode: Mode }
  | { type: 'configure'; config: DeskConfig }
  | { type: 'choose'; key: string }
  | { type: 'team'; index: number }
  | { type: 'follow' }
  | { type: 'all-projects' }
  | { type: 'step'; delta: 1 | -1; horizontal?: boolean }
  | { type: 'trace'; direction: 'up' | 'down' }
  | { type: 'filter'; filter: Filter }
  | { type: 'seek'; time: number }
  | { type: 'cue'; next: 'event' | 'exchange' | 'previous' }
  | { type: 'restart' | 'next-round' }
  | { type: 'language'; lang: Lang | null }
  | { type: 'tour' }
  | { type: 'showcase' }
  | { type: 'hold'; hold: boolean }

const prefsKey = 'dsh.imbusy.desk.v2'
const keys: Cue[] = ['fork', 'join', 'review', 'changes', 'replay', 'rebuild', 'release', 'handoff', 'verify']
export function highlights(plan: Plan) {
  return plan.events.filter(
    (e) =>
      (keys.includes(e.kind) || (plan.scene.id !== 'rush' && e.kind === 'progress' && e.time > 0)) &&
      (e.kind !== 'handoff' || !plan.events.some((o) => o.kind === 'fork' && o.time === e.time)),
  )
}
export class DeskModel {
  private mode: Mode = 'explore'
  private lang: Lang | null = null
  private plan: Plan = planRound('rush')
  private lastDemo: DeskConfig = { scene: 'rush', mode: 'explore', size: scenes.rush.size, classic: false }
  private time = this.plan.events.find((e) => e.kind === 'fork')!.time + 650
  private pin: string | null = null
  private teamPin: number | null = null
  private allProjects = false
  private filter: Filter = 'all'
  private tour = false
  private showcase = false
  private visitAt = 0
  private holds = 0
  classic = false
  saved = false

  constructor() {
    try {
      const data = JSON.parse(localStorage.getItem(prefsKey) ?? 'null')
      if (data && isScene(data.scene)) {
        this.configure({ scene: data.scene, size: data.size, mode: data.mode })
        this.lang = data.lang === 0 || data.lang === 1 ? data.lang : null
        this.saved = true
      }
    } catch {
      /* localStorage is optional in a host surface */
    }
  }

  position(): DeskPosition {
    return { round: this.plan.round, time: this.time }
  }
  restore(position: DeskPosition) {
    if (
      !Number.isInteger(position.round) ||
      position.round < 1 ||
      !Number.isFinite(position.time) ||
      position.time < 0
    )
      return
    this.pin = null
    this.teamPin = null
    this.manual()
    if (position.round !== this.plan.round) this.plan = this.nextPlan(position.round)
    this.time = Math.min(position.time, this.plan.duration - 1)
    this.visitAt = this.time + 9000
  }
  get held() {
    return this.holds > 0
  }
  get total() {
    return this.plan.size * this.plan.teams.length
  }
  config(): DeskConfig {
    return { scene: this.plan.scene.id, size: this.plan.size, mode: this.mode, classic: this.classic }
  }

  private persist() {
    try {
      localStorage.setItem(
        prefsKey,
        JSON.stringify({ ...(this.plan.work ? this.lastDemo : this.config()), lang: this.lang }),
      )
    } catch {
      /* No persistence in private browsing */
    }
    this.saved = true
  }
  private nextPlan(round: number): Plan {
    return this.plan.work
      ? planShift(this.plan.work.spec, round)
      : planRound(this.plan.scene.id, round, this.plan.size)
  }
  private load(plan: Plan) {
    this.plan = plan
    this.time = 0
    this.visitAt = 0
    this.allProjects = false
    this.filter = 'all'
    this.pin = null
    this.teamPin = null
  }
  configure(config: DeskConfig) {
    if (config.classic !== undefined) this.classic = !!config.classic
    // A local checklist owns its length. A remote client can switch views but
    // cannot replace a checklist using a bare count or the opaque 'work' tag.
    const scene = isScene(config.scene) ? config.scene : this.plan.scene.id
    const changed = scene !== this.plan.scene.id
    if (scene !== 'work' && config.scene !== 'work') {
      const size =
        typeof config.size === 'number'
          ? clipSize(config.size)
          : changed
            ? scenes[scene].size
            : this.plan.size
      if (changed || size !== this.plan.size) this.load(planRound(scene, 1, size))
    }
    if (config.mode === 'explore' || config.mode === 'kanban') {
      if (config.mode !== this.mode) this.filter = 'all'
      this.mode = config.mode
    } else if (changed) this.mode = scene === 'software' ? 'kanban' : 'explore'
  }
  snapshot(): DeskSnapshot {
    const frame = frameAt(this.plan, this.time)
    const selected = this.pin ? frame.byKey.get(this.pin) : undefined
    const focus =
      selected ?? (this.teamPin !== null ? frame.teams[this.teamPin]?.lead : undefined) ?? frame.active
    return {
      frame,
      focus,
      allProjects: this.allProjects,
      mode: this.mode,
      pinned: this.pin !== null || this.teamPin !== null,
      filter: this.filter,
      lang: this.lang,
      classic: this.classic,
      tour: this.tour,
      showcase: this.showcase,
    }
  }
  tick(ms: number) {
    if (this.held) return
    this.time += ms
    if (this.time >= this.plan.duration) {
      const remaining = this.time - this.plan.duration
      if (this.showcase && !this.plan.work) {
        const next = ids[(ids.indexOf(this.plan.scene.id) + 1) % ids.length]!
        this.load(planRound(next))
      } else {
        this.plan = this.nextPlan(this.plan.round + 1)
        this.visitAt = 0
      }
      this.time = remaining
    }
    if (this.tour && this.time >= this.visitAt) {
      this.teamPin = ((this.teamPin ?? -1) + 1) % this.plan.teams.length
      this.visitAt = this.time + 9000
    }
  }

  private manual() {
    this.tour = false
    this.showcase = false
  }
  private select(key: string) {
    if (!this.plan.byKey.has(key)) return
    this.manual()
    this.teamPin = null
    this.pin = key
    const t = this.snapshot().focus
    if (!matches(t, this.filter)) this.filter = 'all'
  }
  dispatch(action: DeskAction) {
    switch (action.type) {
      case 'hold':
        this.holds = Math.max(0, this.holds + (action.hold ? 1 : -1))
        break
      case 'start-work': {
        const plan = planShift(action.spec)
        this.manual()
        if (!this.plan.work) this.lastDemo = this.config()
        this.load(plan)
        this.mode = action.mode
        this.classic = false
        break
      }
      case 'configure': {
        const c = action.config
        if ((c.scene && c.scene !== this.plan.scene.id) || c.size !== undefined) this.manual()
        this.configure(c)
        this.persist()
        break
      }
      case 'choose':
        this.select(action.key)
        break
      case 'all-projects':
        this.allProjects = !this.allProjects
        break
      case 'team': {
        this.manual()
        this.allProjects = false
        this.pin = null
        this.teamPin = (action.index + this.plan.teams.length) % this.plan.teams.length
        break
      }
      case 'follow':
        this.pin = null
        this.teamPin = null
        this.manual()
        break
      case 'trace': {
        const dest = this.snapshot().focus[action.direction][0]
        if (dest) this.select(dest)
        break
      }
      case 'step': {
        const { frame, focus } = this.snapshot()
        const team = frame.teams[focus.team]!
        const pool = this.allProjects ? [...frame.byKey.values()] : team.tasks
        const tasks =
          this.mode === 'kanban'
            ? pool.filter((t) => matches(t, this.filter)).sort((a, b) => lane[a.status] - lane[b.status])
            : team.rows.flat()
        let index = tasks.indexOf(focus)
        if (this.mode === 'kanban' && action.horizontal) {
          for (let n = 1; n <= 4; n++) {
            const col = (lane[focus.status] + action.delta * n + 4) % 4
            const next = tasks.find((t) => lane[t.status] === col)
            if (next) {
              this.select(next.key)
              break
            }
          }
        } else if (tasks.length) {
          index =
            index < 0
              ? action.delta > 0
                ? 0
                : tasks.length - 1
              : (index + tasks.length + action.delta) % tasks.length
          this.select(tasks[index]!.key)
        }
        break
      }
      case 'filter': {
        this.filter = action.filter
        const { focus, frame } = this.snapshot()
        if (!matches(focus, this.filter)) {
          const pool = this.allProjects ? [...frame.byKey.values()] : frame.teams[focus.team]!.tasks
          const first = pool.find((t) => matches(t, this.filter))
          if (first) this.select(first.key)
        }
        break
      }
      case 'next-round':
        this.manual()
        this.load(this.nextPlan(this.plan.round + 1))
        break
      case 'restart':
        this.manual()
        this.load(this.nextPlan(1))
        break
      case 'language':
        this.lang = action.lang
        this.persist()
        break
      case 'tour':
        if (this.plan.work) break
        this.tour = !this.tour
        if (this.tour) {
          this.pin = null
          this.teamPin = this.snapshot().focus.team
          this.visitAt = this.time + 9000
        } else this.teamPin = null
        break
      case 'showcase':
        if (this.plan.work) break
        this.showcase = !this.showcase
        this.pin = null
        this.teamPin = null
        break
      case 'seek':
      case 'cue': {
        this.manual()
        let time: number
        if (action.type === 'seek') {
          if (!Number.isFinite(action.time)) break
          time = action.time
        } else {
          const cues = highlights(this.plan)
          const list =
            action.next === 'exchange' && this.plan.routes.length
              ? cues.filter((e) => e.kind === 'fork' || e.kind === 'join' || e.kind === 'handoff')
              : cues
          time =
            action.next === 'previous'
              ? (list.findLast((e) => e.time < this.time - 300)?.time ?? 0)
              : (list.find((e) => e.time > this.time)?.time ?? 0)
        }
        this.time = Math.min(this.plan.duration - 1, Math.max(0, time))
        if (action.type === 'cue') {
          this.pin = null
          this.teamPin = null
        }
        this.visitAt = this.time + 9000
        break
      }
    }
  }
}
