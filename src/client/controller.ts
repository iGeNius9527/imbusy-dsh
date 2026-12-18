/**
 * Reactive Browser Simulation & Studio UX Controller (`ImbusyClientController`).
 *
 * Strictly adheres to DeepSeek Harness Web Client data-layer discipline:
 * - Zero React imports; publishes an immutable `ImbusyTheaterSnapshot` via a stable
 *   `{ getSnapshot, subscribe }` `HostObservable` source consumed through slot `inject.hooks`.
 * - Reference-counted `requestAnimationFrame` / Eco timer loop: consumes 0.00% CPU when
 *   no theater surface is visible or when paused.
 * - Non-destructive 5-tab `SwitcherSession` live background preview with `Space` apply,
 *   `Enter` confirm, and `Esc` lossless rollback.
 * - Syncs seamlessly with Host `ImbusyHostService` over `ctx.connection.rpc` when available.
 */
import {
  ALL_CONCRETE_THEMES,
  ALL_PERSONAS,
  applyWorkspaceDisguise,
  BUILTIN_COLLAB_VIEWS,
  BUILTIN_LAYOUTS,
  builtinMissions,
  captureCollabSnapshot,
  computeTiles,
  findSpatialNeighbor,
  HARD_MAX_AGENTS,
  MIN_DEFAULT_AGENTS,
  normalizeCustomMission,
  resolveThemePalette,
  Simulation,
  type CollabSnapshot,
  type ThemePalette,
  type TileRect,
} from '../core/index.ts'
import {
  RPC_CHANNEL,
  RPC_DISPATCH,
  RPC_GET_STATE,
  type CollabViewId,
  type HostBridgeSnapshot,
  type LayoutStrategyId,
  type RemoteTheaterCommand,
  type ThemeSlug,
} from '../types.ts'

import { DeskModel, type DeskSnapshot, type DeskAction } from './desk/model.ts'

export type SwitcherTabId = 'views' | 'themes' | 'missions' | 'personas' | 'layout'

export const ALL_SWITCHER_TABS: readonly SwitcherTabId[] = [
  'views',
  'themes',
  'missions',
  'personas',
  'layout',
]

export interface SwitcherBaseline {
  readonly board: CollabViewId
  readonly themeSlug: ThemeSlug
  readonly missionIdx: number
  readonly focusedPersonaIdx: number
  readonly layout: LayoutStrategyId
  readonly agentCount: number
  readonly speed: number
  readonly stealth: boolean
  readonly eco: boolean
}

export interface SwitcherModalState {
  readonly activeTab: SwitcherTabId
  readonly cursorByTab: Readonly<Record<SwitcherTabId, number>>
  readonly baseline: SwitcherBaseline
}

export interface SwitchToast {
  readonly category: string
  readonly value: string
  readonly expiresAt: number
}

export type JiraFilterMode = 'all' | 'p0' | 'active' | 'blocked' | 'done'

export interface ImbusyTheaterSnapshot {
  readonly desk: DeskSnapshot
  readonly collab: CollabSnapshot
  readonly board: CollabViewId
  readonly themeSlug: ThemeSlug
  readonly palette: ThemePalette
  readonly layout: LayoutStrategyId
  readonly speed: number
  readonly paused: boolean
  readonly stealth: boolean
  readonly eco: boolean
  readonly focusedIdx: number
  readonly zoomed: boolean
  readonly immersiveFullscreen: boolean
  readonly helpOpen: boolean
  readonly switcher: SwitcherModalState | null
  readonly toast: SwitchToast | null
  readonly jiraFilter: JiraFilterMode
  readonly jiraSearch: string
  readonly missions: readonly {
    readonly id: string
    readonly kind: string
    readonly ticketPrefix: string
    readonly company: string
    readonly repoName: string
    readonly branch: string
    readonly sprintGoal: string
  }[]
  readonly missionIdx: number
  readonly hostConnected: boolean
}

export type TheaterAction =
  | { readonly kind: 'desk'; readonly action: DeskAction }
  | { readonly kind: 'set-board'; readonly board: CollabViewId; readonly silent?: boolean }
  | { readonly kind: 'cycle-board'; readonly reverse?: boolean }
  | { readonly kind: 'set-theme'; readonly theme: ThemeSlug; readonly silent?: boolean }
  | { readonly kind: 'cycle-theme'; readonly reverse?: boolean }
  | { readonly kind: 'toggle-polarity' }
  | { readonly kind: 'set-mission'; readonly index: number; readonly silent?: boolean }
  | { readonly kind: 'set-mission-id'; readonly id: string }
  | { readonly kind: 'cycle-mission'; readonly reverse?: boolean }
  | { readonly kind: 'set-layout'; readonly layout: LayoutStrategyId; readonly silent?: boolean }
  | { readonly kind: 'cycle-layout'; readonly reverse?: boolean }
  | { readonly kind: 'focus-agent'; readonly index: number }
  | { readonly kind: 'cycle-focus'; readonly reverse?: boolean }
  | { readonly kind: 'spatial-focus'; readonly dir: 'left' | 'right' | 'up' | 'down' }
  | { readonly kind: 'toggle-zoom' }
  | { readonly kind: 'set-zoom'; readonly zoomed: boolean }
  | { readonly kind: 'toggle-fullscreen' }
  | { readonly kind: 'set-focused-persona'; readonly personaIdx: number; readonly silent?: boolean }
  | { readonly kind: 'cycle-focused-persona'; readonly reverse?: boolean }
  | { readonly kind: 'shuffle-personas' }
  | { readonly kind: 'add-agent' }
  | { readonly kind: 'remove-agent' }
  | { readonly kind: 'set-agent-count'; readonly count: number; readonly silent?: boolean }
  | { readonly kind: 'reroll'; readonly count?: number }
  | { readonly kind: 'adjust-speed'; readonly delta: 'faster' | 'slower' }
  | { readonly kind: 'set-speed'; readonly speed: number; readonly silent?: boolean }
  | { readonly kind: 'toggle-pause' }
  | { readonly kind: 'toggle-stealth' }
  | { readonly kind: 'toggle-eco' }
  | { readonly kind: 'toggle-help' }
  | { readonly kind: 'close-modals' }
  | { readonly kind: 'open-switcher'; readonly tab?: SwitcherTabId }
  | { readonly kind: 'switcher-tab'; readonly tab: SwitcherTabId }
  | { readonly kind: 'switcher-cursor'; readonly cursor: number; readonly preview?: boolean }
  | { readonly kind: 'switcher-step'; readonly delta: 1 | -1 }
  | { readonly kind: 'switcher-apply-stay' }
  | { readonly kind: 'switcher-confirm' }
  | { readonly kind: 'switcher-cancel' }
  | { readonly kind: 'set-jira-filter'; readonly filter: JiraFilterMode }
  | { readonly kind: 'set-jira-search'; readonly query: string }

export interface ClientRpcCaller {
  call(
    channel: string,
    endpoint: string,
    payload: unknown,
    signal?: AbortSignal,
  ): Promise<
    | { readonly ok: true; readonly value: unknown }
    | { readonly ok: false; readonly error: { readonly code: string; readonly message: string } }
  >
}

export interface HostObservableSource<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

const STORAGE_KEY = 'dsh.imbusy.prefs.v1'
const SPEED_STEPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4] as const
const ALL_THEME_OPTIONS: readonly ThemeSlug[] = ['dsh-auto', ...ALL_CONCRETE_THEMES.map((t) => t.slug)]

interface PersistedPrefs {
  readonly board?: CollabViewId
  readonly themeSlug?: ThemeSlug
  readonly lastDarkTheme?: Exclude<ThemeSlug, 'dsh-auto'>
  readonly lastLightTheme?: Exclude<ThemeSlug, 'dsh-auto'>
  readonly layout?: LayoutStrategyId
  readonly agentCount?: number
  readonly missionId?: string
  readonly speed?: number
  readonly stealth?: boolean
  readonly eco?: boolean
}

export class ImbusyClientController {
  readonly desk = new DeskModel()
  readonly sim: Simulation
  readonly source: HostObservableSource<ImbusyTheaterSnapshot>
  readonly agentCountSource: HostObservableSource<number>

  private board: CollabViewId = 'book'
  private themeSlug: ThemeSlug = 'dsh-auto'
  private hostColorScheme: 'light' | 'dark' = 'dark'
  private lastDarkTheme: Exclude<ThemeSlug, 'dsh-auto'> = 'tokyo-night'
  private lastLightTheme: Exclude<ThemeSlug, 'dsh-auto'> = 'light'
  private layout: LayoutStrategyId = 'bsp'
  private speed = 1
  private paused = false
  private stealth = false
  private eco = false
  private focusedIdx = 0
  private zoomed = false
  private immersiveFullscreen = false
  private helpOpen = false
  private switcher: SwitcherModalState | null = null
  private toast: SwitchToast | null = null
  private jiraFilter: JiraFilterMode = 'all'
  private jiraSearch = ''
  private hostConnected = false
  private lastAppliedHostCmdSeq = 0

  private snapshotCache: ImbusyTheaterSnapshot
  private readonly listeners = new Set<() => void>()
  private readonly countListeners = new Set<() => void>()
  private lastPublishedCount: number

  private activeViewers = 0
  private rafId: number | null = null
  private ecoTimerId: ReturnType<typeof setInterval> | null = null
  private hostPollId: ReturnType<typeof setInterval> | null = null
  private lastFrameTs = 0
  private disposed = false
  private rpc: ClientRpcCaller | null = null

  constructor(options?: { readonly seed?: number; readonly hostColorScheme?: 'light' | 'dark' }) {
    this.hostColorScheme = options?.hostColorScheme ?? 'dark'
    const saved = this.loadPrefs()

    this.sim = new Simulation({
      ...(options?.seed !== undefined ? { seed: options.seed } : {}),
      initialCount: saved.agentCount ?? 10,
    })

    if (saved.board && BUILTIN_COLLAB_VIEWS.some((v) => v.id === saved.board)) {
      this.board = saved.board
    }
    if (saved.themeSlug && ALL_THEME_OPTIONS.includes(saved.themeSlug)) {
      this.themeSlug = saved.themeSlug
    }
    if (saved.lastDarkTheme) this.lastDarkTheme = saved.lastDarkTheme
    if (saved.lastLightTheme) this.lastLightTheme = saved.lastLightTheme
    if (saved.layout && BUILTIN_LAYOUTS.some((l) => l.id === saved.layout)) {
      this.layout = saved.layout
    }
    if (saved.missionId) {
      this.sim.selectMissionById(saved.missionId)
    }
    if (saved.speed && Number.isFinite(saved.speed)) {
      this.speed = Math.max(0.25, Math.min(4, saved.speed))
    }
    if (saved.stealth !== undefined) this.stealth = saved.stealth
    if (saved.eco !== undefined) this.eco = saved.eco

    this.lastPublishedCount = this.desk.total
    this.snapshotCache = this.buildSnapshot()

    this.source = {
      getSnapshot: () => this.snapshotCache,
      subscribe: (listener) => {
        this.listeners.add(listener)
        return () => {
          this.listeners.delete(listener)
        }
      },
    }

    this.agentCountSource = {
      getSnapshot: () => this.lastPublishedCount,
      subscribe: (listener) => {
        this.countListeners.add(listener)
        return () => {
          this.countListeners.delete(listener)
        }
      },
    }
  }

  connectHostRpc(rpc: ClientRpcCaller): void {
    this.rpc = rpc
    void this.pullHostState(true)
  }

  setHostColorScheme(scheme: 'light' | 'dark'): void {
    if (this.hostColorScheme === scheme) return
    this.hostColorScheme = scheme
    this.publish()
  }

  /** Called when a theater view mounts on screen so the frame loop runs ONLY while visible. */
  attachViewer(): () => void {
    this.activeViewers += 1
    this.syncLoopState()
    if (this.activeViewers === 1 && this.rpc) {
      void this.pullHostState(false)
    }
    return () => {
      this.activeViewers = Math.max(0, this.activeViewers - 1)
      this.syncLoopState()
    }
  }

  /** Explicit deterministic tick entrypoint (used by frame loop and unit tests). */
  stepSimulation(dtMs: number): void {
    if (this.disposed || this.paused || dtMs <= 0) return
    const scaledDt = Math.max(1, Math.round(Math.min(120, dtMs) * this.speed))
    if (!this.desk.classic) {
      if (this.desk.held) return
      const previous = this.desk.config().scene
      this.desk.tick(scaledDt)
      if (previous !== this.desk.config().scene)
        this.pushHostCommand({ kind: 'set-desk', config: this.desk.config() })
      this.publish(true)
      return
    }
    const dirty = this.sim.tick(scaledDt)
    if (this.toast && Date.now() >= this.toast.expiresAt) {
      this.toast = null
      this.publish()
      return
    }
    if (dirty) {
      this.publish()
    }
  }

  dispatch(action: TheaterAction): void {
    if (this.disposed) return

    switch (action.kind) {
      case 'desk': {
        this.desk.dispatch(action.action)
        if (action.action.type === 'configure' || action.action.type === 'start-work') {
          this.pushHostCommand({ kind: 'set-desk', config: this.desk.config() })
        }
        if (
          action.action.type === 'restart' ||
          action.action.type === 'next-round' ||
          action.action.type === 'cue'
        ) {
          this.pushHostCommand({ kind: 'seek-desk', position: this.desk.position() })
        }
        if (
          action.action.type === 'hold' ||
          action.action.type === 'configure' ||
          action.action.type === 'start-work'
        )
          this.syncLoopState()
        break
      }
      case 'set-board': {
        this.board = action.board
        if (!action.silent) {
          const meta = BUILTIN_COLLAB_VIEWS.find((v) => v.id === action.board)
          this.showToast('VIEW', meta ? meta.titleEn : action.board)
          this.pushHostCommand({ kind: 'set-board', board: action.board })
          this.savePrefs()
        }
        break
      }

      case 'cycle-board': {
        const idx = BUILTIN_COLLAB_VIEWS.findIndex((v) => v.id === this.board)
        const delta = action.reverse ? BUILTIN_COLLAB_VIEWS.length - 1 : 1
        const next = BUILTIN_COLLAB_VIEWS[(idx + delta) % BUILTIN_COLLAB_VIEWS.length]!
        this.board = next.id
        this.showToast('VIEW', next.titleEn)
        this.pushHostCommand({ kind: 'set-board', board: next.id })
        this.savePrefs()
        break
      }

      case 'set-theme': {
        this.applyThemeSlug(action.theme)
        if (!action.silent) {
          const label =
            action.theme === 'dsh-auto'
              ? 'DSH Adaptive (Auto Light/Dark)'
              : resolveThemePalette(action.theme, this.hostColorScheme).name
          this.showToast('THEME', label)
          this.pushHostCommand({ kind: 'set-theme', theme: action.theme })
          this.savePrefs()
        }
        break
      }

      case 'cycle-theme': {
        const idx = ALL_THEME_OPTIONS.indexOf(this.themeSlug)
        const delta = action.reverse ? ALL_THEME_OPTIONS.length - 1 : 1
        const nextSlug = ALL_THEME_OPTIONS[(idx + delta) % ALL_THEME_OPTIONS.length]!
        this.applyThemeSlug(nextSlug)
        const label =
          nextSlug === 'dsh-auto' ? 'DSH Adaptive' : resolveThemePalette(nextSlug, this.hostColorScheme).name
        this.showToast('THEME', label)
        this.pushHostCommand({ kind: 'set-theme', theme: nextSlug })
        this.savePrefs()
        break
      }

      case 'toggle-polarity': {
        const curPal = resolveThemePalette(this.themeSlug, this.hostColorScheme)
        const nextSlug = curPal.isLight ? this.lastDarkTheme : this.lastLightTheme
        this.applyThemeSlug(nextSlug)
        const nextPal = resolveThemePalette(nextSlug, this.hostColorScheme)
        this.showToast(nextPal.isLight ? '☀ LIGHT' : '☾ DARK', nextPal.name)
        this.pushHostCommand({ kind: 'set-theme', theme: nextSlug })
        this.savePrefs()
        break
      }

      case 'set-mission': {
        this.sim.selectMission(action.index)
        this.clampFocus()
        if (!action.silent) {
          const cur = this.sim.currentMission()
          this.showToast('EPIC', `${cur.company}/${cur.repoName} — ${cur.sprintGoal}`)
          this.pushHostCommand({ kind: 'set-mission', missionId: cur.id })
          this.savePrefs()
        }
        break
      }

      case 'set-mission-id': {
        if (this.sim.selectMissionById(action.id)) {
          this.clampFocus()
          const cur = this.sim.currentMission()
          this.showToast('EPIC', `${cur.company}/${cur.repoName}`)
          this.pushHostCommand({ kind: 'set-mission', missionId: cur.id })
          this.savePrefs()
        }
        break
      }

      case 'cycle-mission': {
        this.sim.cycleMission(Boolean(action.reverse))
        this.clampFocus()
        const cur = this.sim.currentMission()
        this.showToast('EPIC', `${cur.company}/${cur.repoName}`)
        this.pushHostCommand({ kind: 'set-mission', missionId: cur.id })
        this.savePrefs()
        break
      }

      case 'set-layout': {
        this.layout = action.layout
        if (!action.silent) {
          const meta = BUILTIN_LAYOUTS.find((l) => l.id === action.layout)
          this.showToast('TILING', meta ? meta.titleEn : action.layout)
          this.pushHostCommand({ kind: 'set-layout', layout: action.layout })
          this.savePrefs()
        }
        break
      }

      case 'cycle-layout': {
        const idx = BUILTIN_LAYOUTS.findIndex((l) => l.id === this.layout)
        const delta = action.reverse ? BUILTIN_LAYOUTS.length - 1 : 1
        const next = BUILTIN_LAYOUTS[(idx + delta) % BUILTIN_LAYOUTS.length]!
        this.layout = next.id
        this.showToast('TILING', next.titleEn)
        this.pushHostCommand({ kind: 'set-layout', layout: next.id })
        this.savePrefs()
        break
      }

      case 'focus-agent': {
        if (this.sim.workers.length > 0) {
          this.focusedIdx = Math.max(0, Math.min(this.sim.workers.length - 1, action.index))
        }
        break
      }

      case 'cycle-focus': {
        const n = this.sim.workers.length
        if (n > 0) {
          const delta = action.reverse ? n - 1 : 1
          this.focusedIdx = (this.focusedIdx + delta) % n
        }
        break
      }

      case 'spatial-focus': {
        const n = this.sim.workers.length
        if (n > 1) {
          const rects: TileRect[] = computeTiles(
            this.layout,
            { x: 0, y: 0, w: 100, h: 100 },
            n,
            this.sim.layoutSeed,
          )
          this.focusedIdx = findSpatialNeighbor(rects, this.focusedIdx, action.dir)
        }
        break
      }

      case 'toggle-zoom': {
        this.zoomed = !this.zoomed
        break
      }

      case 'set-zoom': {
        this.zoomed = action.zoomed
        break
      }

      case 'toggle-fullscreen': {
        this.immersiveFullscreen = !this.immersiveFullscreen
        break
      }

      case 'set-focused-persona': {
        const w = this.sim.workers[this.focusedIdx]
        if (w) {
          w.setPersona(action.personaIdx)
          w.pulseMs = 900
          if (!action.silent) {
            this.showToast('PERSONA', `#${String(w.slotId).padStart(2, '0')} → ${w.persona().displayName}`)
          }
        }
        break
      }

      case 'cycle-focused-persona': {
        const w = this.sim.workers[this.focusedIdx]
        if (w) {
          w.cyclePersona(Boolean(action.reverse))
          w.pulseMs = 900
          this.showToast('PERSONA', `#${String(w.slotId).padStart(2, '0')} → ${w.persona().displayName}`)
        }
        break
      }

      case 'shuffle-personas': {
        this.sim.randomizeAllPersonas()
        this.showToast('PERSONAS', 'Shuffled all active agent CLIs')
        this.pushHostCommand({ kind: 'shuffle-personas' })
        break
      }

      case 'add-agent': {
        if (this.sim.addAgent()) {
          this.focusedIdx = this.sim.workers.length - 1
          this.showToast('SWARM', `${this.sim.workers.length} concurrent agents`)
          this.pushHostCommand({ kind: 'set-agents', count: this.sim.workers.length })
          this.savePrefs()
        }
        break
      }

      case 'remove-agent': {
        if (this.sim.removeAgent()) {
          this.clampFocus()
          this.showToast('SWARM', `${this.sim.workers.length} concurrent agents`)
          this.pushHostCommand({ kind: 'set-agents', count: this.sim.workers.length })
          this.savePrefs()
        }
        break
      }

      case 'set-agent-count': {
        this.sim.setTeamSize(action.count)
        this.clampFocus()
        if (!action.silent) {
          this.showToast('SWARM', `${this.sim.workers.length} concurrent agents`)
          this.pushHostCommand({ kind: 'set-agents', count: this.sim.workers.length })
          this.savePrefs()
        }
        break
      }

      case 'reroll': {
        const nextCount =
          action.count !== undefined
            ? Math.max(MIN_DEFAULT_AGENTS, Math.min(HARD_MAX_AGENTS, Math.round(action.count)))
            : this.sim.rng.rangeInclusive(4, 18)
        this.sim.respawnTeam(nextCount)
        this.clampFocus()
        this.zoomed = false
        this.showToast('REROLL', `Spawned ${this.sim.workers.length}-agent causal DAG`)
        this.pushHostCommand({ kind: 'reroll', count: this.sim.workers.length })
        this.savePrefs()
        break
      }

      case 'adjust-speed': {
        let bestIdx = 0
        let bestDist = Number.POSITIVE_INFINITY
        SPEED_STEPS.forEach((s, i) => {
          const d = Math.abs(s - this.speed)
          if (d < bestDist) {
            bestDist = d
            bestIdx = i
          }
        })
        const nextIdx =
          action.delta === 'faster' ? Math.min(SPEED_STEPS.length - 1, bestIdx + 1) : Math.max(0, bestIdx - 1)
        this.speed = SPEED_STEPS[nextIdx]!
        this.showToast('SPEED', `${this.speed}x stream velocity`)
        this.pushHostCommand({ kind: 'set-speed', speed: this.speed })
        this.savePrefs()
        break
      }

      case 'set-speed': {
        this.speed = Math.max(0.25, Math.min(4, action.speed))
        if (!action.silent) {
          this.showToast('SPEED', `${this.speed}x stream velocity`)
          this.pushHostCommand({ kind: 'set-speed', speed: this.speed })
          this.savePrefs()
        }
        break
      }

      case 'toggle-pause': {
        this.paused = !this.paused
        this.showToast('STREAM', this.paused ? 'Paused (0.0% CPU)' : 'Resumed live causal flow')
        this.pushHostCommand({ kind: 'set-paused', paused: this.paused })
        this.syncLoopState()
        break
      }

      case 'toggle-stealth': {
        this.stealth = !this.stealth
        this.showToast('STEALTH', this.stealth ? 'Daemon telemetry mode ON' : 'Interactive ribbon ON')
        this.pushHostCommand({ kind: 'set-stealth', stealth: this.stealth })
        this.savePrefs()
        break
      }

      case 'toggle-eco': {
        this.eco = !this.eco
        this.showToast('ECO', this.eco ? '10 FPS low-power cadence' : '60 FPS Retina smooth cadence')
        this.pushHostCommand({ kind: 'set-eco', eco: this.eco })
        this.savePrefs()
        this.syncLoopState()
        break
      }

      case 'toggle-help': {
        this.switcher = null
        this.helpOpen = !this.helpOpen
        break
      }

      case 'close-modals': {
        if (this.switcher) {
          this.restoreBaseline(this.switcher.baseline)
          this.switcher = null
        } else if (this.helpOpen) {
          this.helpOpen = false
        } else if (this.zoomed) {
          this.zoomed = false
        } else if (this.immersiveFullscreen) {
          this.immersiveFullscreen = false
        }
        break
      }

      case 'open-switcher': {
        this.helpOpen = false
        const tab = action.tab ?? this.switcher?.activeTab ?? 'views'
        const baseline = this.switcher?.baseline ?? this.captureBaseline()
        this.switcher = {
          activeTab: tab,
          cursorByTab: this.currentCursors(),
          baseline,
        }
        break
      }

      case 'switcher-tab': {
        if (!this.switcher) break
        this.switcher = {
          ...this.switcher,
          activeTab: action.tab,
        }
        break
      }

      case 'switcher-cursor': {
        if (!this.switcher) break
        const tab = this.switcher.activeTab
        const len = this.switcherItemCount(tab)
        const clamped = ((action.cursor % len) + len) % len
        this.switcher = {
          ...this.switcher,
          cursorByTab: { ...this.switcher.cursorByTab, [tab]: clamped },
        }
        if (action.preview !== false) {
          this.previewSwitcherItem(tab, clamped)
        }
        break
      }

      case 'switcher-step': {
        if (!this.switcher) break
        const tab = this.switcher.activeTab
        const cur = this.switcher.cursorByTab[tab]
        const len = this.switcherItemCount(tab)
        const next = (((cur + action.delta) % len) + len) % len
        this.switcher = {
          ...this.switcher,
          cursorByTab: { ...this.switcher.cursorByTab, [tab]: next },
        }
        this.previewSwitcherItem(tab, next)
        break
      }

      case 'switcher-apply-stay': {
        if (!this.switcher) break
        const tab = this.switcher.activeTab
        this.previewSwitcherItem(tab, this.switcher.cursorByTab[tab])
        this.switcher = {
          ...this.switcher,
          baseline: this.captureBaseline(),
        }
        this.savePrefs()
        this.syncCurrentStateToHost()
        this.showToast('APPLIED', 'Live preview locked — continue tuning')
        break
      }

      case 'switcher-confirm': {
        if (!this.switcher) break
        const tab = this.switcher.activeTab
        this.previewSwitcherItem(tab, this.switcher.cursorByTab[tab])
        this.switcher = null
        this.savePrefs()
        this.syncCurrentStateToHost()
        this.showToast('STUDIO', `${this.board.toUpperCase()} · ${this.sim.workers.length} agents`)
        break
      }

      case 'switcher-cancel': {
        if (!this.switcher) break
        this.restoreBaseline(this.switcher.baseline)
        this.switcher = null
        this.showToast('REVERTED', 'Restored state prior to preview')
        break
      }

      case 'set-jira-filter': {
        this.jiraFilter = action.filter
        break
      }

      case 'set-jira-search': {
        this.jiraSearch = action.query
        break
      }
    }

    this.publish()
  }

  private captureBaseline(): SwitcherBaseline {
    return {
      board: this.board,
      themeSlug: this.themeSlug,
      missionIdx: this.sim.missionIdx,
      focusedPersonaIdx: this.sim.workers[this.focusedIdx]?.personaIdx ?? 0,
      layout: this.layout,
      agentCount: this.sim.workers.length,
      speed: this.speed,
      stealth: this.stealth,
      eco: this.eco,
    }
  }

  private restoreBaseline(b: SwitcherBaseline): void {
    this.board = b.board
    this.applyThemeSlug(b.themeSlug)
    if (this.sim.missionIdx !== b.missionIdx) {
      this.sim.selectMission(b.missionIdx)
    }
    if (this.sim.workers.length !== b.agentCount) {
      this.sim.setTeamSize(b.agentCount)
    }
    this.clampFocus()
    this.sim.workers[this.focusedIdx]?.setPersona(b.focusedPersonaIdx)
    this.layout = b.layout
    this.speed = b.speed
    this.stealth = b.stealth
    this.eco = b.eco
    this.syncLoopState()
  }

  private currentCursors(): Record<SwitcherTabId, number> {
    return {
      views: Math.max(
        0,
        BUILTIN_COLLAB_VIEWS.findIndex((v) => v.id === this.board),
      ),
      themes: Math.max(0, ALL_THEME_OPTIONS.indexOf(this.themeSlug)),
      missions: this.sim.missionIdx,
      personas: this.sim.workers[this.focusedIdx]?.personaIdx ?? 0,
      layout: Math.max(
        0,
        BUILTIN_LAYOUTS.findIndex((l) => l.id === this.layout),
      ),
    }
  }

  switcherItemCount(tab: SwitcherTabId): number {
    switch (tab) {
      case 'views':
        return BUILTIN_COLLAB_VIEWS.length
      case 'themes':
        return ALL_THEME_OPTIONS.length
      case 'missions':
        return Math.max(1, this.sim.missions.length)
      case 'personas':
        return ALL_PERSONAS.length
      case 'layout':
        // 3 layouts + 4 swarm scale presets (4, 8, 14, 20)
        return BUILTIN_LAYOUTS.length + 4
    }
  }

  private previewSwitcherItem(tab: SwitcherTabId, cursor: number): void {
    switch (tab) {
      case 'views': {
        const v = BUILTIN_COLLAB_VIEWS[cursor]
        if (v) this.board = v.id
        break
      }
      case 'themes': {
        const slug = ALL_THEME_OPTIONS[cursor]
        if (slug) this.applyThemeSlug(slug)
        break
      }
      case 'missions': {
        this.sim.selectMission(cursor)
        this.clampFocus()
        break
      }
      case 'personas': {
        const w = this.sim.workers[this.focusedIdx]
        if (w) {
          w.setPersona(cursor)
          w.pulseMs = 700
        }
        break
      }
      case 'layout': {
        if (cursor < BUILTIN_LAYOUTS.length) {
          this.layout = BUILTIN_LAYOUTS[cursor]!.id
        } else {
          const presets = [4, 8, 14, 20] as const
          const target = presets[cursor - BUILTIN_LAYOUTS.length] ?? 10
          this.sim.setTeamSize(target)
          this.clampFocus()
        }
        break
      }
    }
  }

  private applyThemeSlug(slug: ThemeSlug): void {
    this.themeSlug = slug
    if (slug !== 'dsh-auto') {
      const pal = resolveThemePalette(slug, this.hostColorScheme)
      if (pal.isLight) this.lastLightTheme = pal.slug
      else this.lastDarkTheme = pal.slug
    }
  }

  private clampFocus(): void {
    if (this.sim.workers.length === 0) {
      this.focusedIdx = 0
    } else if (this.focusedIdx >= this.sim.workers.length) {
      this.focusedIdx = this.sim.workers.length - 1
    }
  }

  private showToast(category: string, value: string): void {
    this.toast = {
      category,
      value,
      expiresAt: Date.now() + 2400,
    }
  }

  private syncLoopState(): void {
    const shouldRun =
      !this.disposed && this.activeViewers > 0 && !this.paused && (this.desk.classic || !this.desk.held)

    if (this.rpc && this.activeViewers > 0 && !this.disposed && this.hostPollId === null) {
      this.hostPollId = setInterval(() => {
        void this.pullHostState(false)
      }, 1500)
    }
    if (!shouldRun) {
      this.stopTimers()
      return
    }

    if (this.eco) {
      if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(this.rafId)
        this.rafId = null
      }
      if (this.ecoTimerId === null) {
        this.ecoTimerId = setInterval(() => {
          this.stepSimulation(100)
        }, 100)
      }
    } else {
      if (this.ecoTimerId !== null) {
        clearInterval(this.ecoTimerId)
        this.ecoTimerId = null
      }
      if (this.rafId === null) {
        this.lastFrameTs = 0
        this.scheduleNextFrame()
      }
    }
  }

  private scheduleNextFrame(): void {
    if (typeof requestAnimationFrame !== 'function') {
      if (this.ecoTimerId === null) {
        this.ecoTimerId = setInterval(() => this.stepSimulation(50), 50)
      }
      return
    }
    this.rafId = requestAnimationFrame((ts) => {
      this.rafId = null
      if (this.disposed || this.activeViewers <= 0 || this.paused || this.eco) return
      const cadence = this.desk.classic ? 32 : 65
      const dt = this.lastFrameTs > 0 ? Math.min(120, Math.max(8, ts - this.lastFrameTs)) : cadence
      // Publish workspace state at ~15Hz. CSS interpolates short movements between updates.
      if (this.lastFrameTs === 0 || ts - this.lastFrameTs >= cadence) {
        this.lastFrameTs = ts
        this.stepSimulation(dt)
      }
      this.scheduleNextFrame()
    })
  }

  private stopTimers(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    if (this.ecoTimerId !== null) {
      clearInterval(this.ecoTimerId)
      this.ecoTimerId = null
    }
    if (this.activeViewers <= 0 && this.hostPollId !== null) {
      clearInterval(this.hostPollId)
      this.hostPollId = null
    }
  }

  private async pullHostState(isInitial: boolean): Promise<void> {
    if (!this.rpc || this.disposed) return
    try {
      const cursor =
        isInitial || this.desk.classic
          ? {}
          : { desk: this.desk.config(), position: this.desk.position(), seq: this.lastAppliedHostCmdSeq }
      const res = await this.rpc.call(RPC_CHANNEL, RPC_GET_STATE, cursor)
      if (!res.ok || !res.value || this.disposed) return
      const snap = res.value as HostBridgeSnapshot
      this.hostConnected = true

      if (isInitial) {
        // Apply custom missions & workspace repo disguise from Host config
        let missions = [
          ...builtinMissions(),
          ...(snap.config.customMissions ?? []).map((m) => normalizeCustomMission(m)),
        ]
        if (snap.config.useWorkspaceRepo && snap.workspaceRepo?.repoName) {
          missions = applyWorkspaceDisguise(missions, snap.workspaceRepo.repoName, snap.workspaceRepo.branch)
        }
        this.sim.missions = missions
        this.sim.bus.mission = missions[this.sim.missionIdx % missions.length]!

        // If user has no saved localStorage prefs yet, adopt Host cordis.yml defaults
        if (!this.hasSavedPrefs()) {
          this.board = snap.activeState.board
          this.applyThemeSlug(snap.activeState.theme)
          this.layout = snap.activeState.layout
          this.speed = snap.activeState.speed
          this.stealth = snap.activeState.stealth
          this.eco = snap.activeState.eco
          this.sim.selectMissionById(snap.activeState.missionId)
          this.sim.setTeamSize(snap.activeState.agentCount)
          this.clampFocus()
        }
        // A previous client's private checklist cannot be restored from the host.
        // Restore the last public demo without replaying its stale work commands.
        const privateSession = snap.desk?.scene === 'work' || this.desk.config().scene === 'work'
        if (privateSession) {
          this.lastAppliedHostCmdSeq = snap.lastCommand?.seq ?? 0
          this.pushHostCommand({ kind: 'set-desk', config: this.desk.config() })
        } else if (snap.desk && (!this.desk.saved || snap.lastCommand)) this.desk.configure(snap.desk)
        if (!privateSession && snap.lastCommand) {
          this.lastAppliedHostCmdSeq = snap.lastCommand.seq
          if (snap.position) this.desk.restore(snap.position)
          this.paused = snap.activeState.paused
          this.speed = snap.activeState.speed
        } else if (!privateSession && this.desk.saved) {
          this.pushHostCommand({ kind: 'set-desk', config: this.desk.config() })
        }
        this.syncLoopState()
        this.publish()
        return
      }

      // Apply new Host `/imbusy` slash commands or `imbusy_theater` tool commands!
      if (snap.lastCommand && snap.lastCommand.seq > this.lastAppliedHostCmdSeq) {
        for (const item of snap.recent ?? [snap.lastCommand]) {
          if (item.seq <= this.lastAppliedHostCmdSeq) continue
          this.lastAppliedHostCmdSeq = item.seq
          this.applyRemoteCommandFromHost(item.command)
        }
        this.publish()
      }
    } catch {
      // Offline / standalone mode continues 100% locally without interruption
    }
  }

  private applyRemoteCommandFromHost(cmd: RemoteTheaterCommand): void {
    switch (cmd.kind) {
      case 'seek-desk':
        this.desk.restore(cmd.position)
        break
      case 'set-desk':
        this.desk.dispatch({ type: 'configure', config: cmd.config })
        this.syncLoopState()
        break
      case 'set-board':
        this.desk.configure({ classic: true })
        this.board = cmd.board
        this.showToast('HOST /imbusy', `View → ${cmd.board}`)
        break
      case 'set-theme':
        this.applyThemeSlug(cmd.theme)
        this.showToast('HOST /imbusy', `Theme → ${cmd.theme}`)
        break
      case 'toggle-polarity': {
        const cur = resolveThemePalette(this.themeSlug, this.hostColorScheme)
        this.applyThemeSlug(cur.isLight ? this.lastDarkTheme : this.lastLightTheme)
        break
      }
      case 'set-mission':
        this.desk.configure({ classic: true })
        this.sim.selectMissionById(cmd.missionId)
        this.clampFocus()
        this.showToast('HOST /imbusy', `Mission → ${cmd.missionId}`)
        break
      case 'set-layout':
        this.layout = cmd.layout
        break
      case 'set-agents':
        if (!this.desk.classic) this.desk.configure({ size: cmd.count })
        this.sim.setTeamSize(cmd.count)
        this.clampFocus()
        this.showToast('HOST /imbusy', `${this.sim.workers.length} agents`)
        break
      case 'set-speed':
        this.speed = cmd.speed
        break
      case 'set-paused':
        this.paused = cmd.paused
        this.syncLoopState()
        break
      case 'set-stealth':
        this.stealth = cmd.stealth
        break
      case 'set-eco':
        this.eco = cmd.eco
        this.syncLoopState()
        break
      case 'reroll':
        this.sim.respawnTeam(cmd.count ?? this.sim.rng.rangeInclusive(4, 18))
        this.clampFocus()
        this.showToast('HOST /imbusy', `Rerolled ${this.sim.workers.length} agents`)
        break
      case 'shuffle-personas':
        this.sim.randomizeAllPersonas()
        break
      case 'add-custom-mission': {
        this.desk.configure({ classic: true })
        const normalized = normalizeCustomMission(cmd.mission)
        this.sim.missions.push(normalized)
        this.sim.selectMission(this.sim.missions.length - 1)
        this.clampFocus()
        this.showToast('CUSTOM EPIC', normalized.sprintGoal)
        break
      }
    }
    this.savePrefs()
  }

  private pushHostCommand(cmd: RemoteTheaterCommand): void {
    if (!this.rpc || this.disposed) return
    void this.rpc
      .call(RPC_CHANNEL, RPC_DISPATCH, cmd)
      .then((res) => {
        if (res.ok && res.value) {
          const snap = res.value as HostBridgeSnapshot
          if (snap.lastCommand) {
            this.lastAppliedHostCmdSeq = Math.max(this.lastAppliedHostCmdSeq, snap.lastCommand.seq)
          }
        }
      })
      .catch(() => {})
  }

  private syncCurrentStateToHost(): void {
    this.pushHostCommand({ kind: 'set-board', board: this.board })
    this.pushHostCommand({ kind: 'set-theme', theme: this.themeSlug })
    this.pushHostCommand({ kind: 'set-layout', layout: this.layout })
    this.pushHostCommand({ kind: 'set-agents', count: this.sim.workers.length })
    this.pushHostCommand({ kind: 'set-mission', missionId: this.sim.currentMission().id })
  }

  private hasSavedPrefs(): boolean {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) !== null
    } catch {
      return false
    }
  }

  private loadPrefs(): PersistedPrefs {
    try {
      if (typeof localStorage === 'undefined') return {}
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return {}
      return JSON.parse(raw) as PersistedPrefs
    } catch {
      return {}
    }
  }

  private savePrefs(): void {
    try {
      if (typeof localStorage === 'undefined') return
      const payload: PersistedPrefs = {
        board: this.board,
        themeSlug: this.themeSlug,
        lastDarkTheme: this.lastDarkTheme,
        lastLightTheme: this.lastLightTheme,
        layout: this.layout,
        agentCount: this.sim.workers.length,
        missionId: this.sim.currentMission().id,
        speed: this.speed,
        stealth: this.stealth,
        eco: this.eco,
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch {
      // Ignore private-browsing storage quota rejections
    }
  }

  private buildSnapshot(reuseClassic = false): ImbusyTheaterSnapshot {
    const palette = resolveThemePalette(this.themeSlug, this.hostColorScheme)
    const collab = reuseClassic ? this.snapshotCache.collab : captureCollabSnapshot(this.sim, this.focusedIdx)
    return {
      desk: this.desk.snapshot(),
      collab,
      board: this.board,
      themeSlug: this.themeSlug,
      palette,
      layout: this.layout,
      speed: this.speed,
      paused: this.paused,
      stealth: this.stealth,
      eco: this.eco,
      focusedIdx: this.focusedIdx,
      zoomed: this.zoomed,
      immersiveFullscreen: this.immersiveFullscreen,
      helpOpen: this.helpOpen,
      switcher: this.switcher,
      toast: this.toast && Date.now() < this.toast.expiresAt ? this.toast : null,
      jiraFilter: this.jiraFilter,
      jiraSearch: this.jiraSearch,
      missions: this.sim.missions.map((m) => ({
        id: m.id,
        kind: m.kind,
        ticketPrefix: m.ticketPrefix,
        company: m.company,
        repoName: m.repoName,
        branch: m.branch,
        sprintGoal: m.sprintGoal,
      })),
      missionIdx: this.sim.missionIdx,
      hostConnected: this.hostConnected,
    }
  }

  private publish(reuseClassic = false): void {
    this.snapshotCache = this.buildSnapshot(reuseClassic)
    for (const fn of this.listeners) {
      fn()
    }
    const curCount = this.desk.classic ? this.sim.workers.length : this.desk.total
    if (curCount !== this.lastPublishedCount) {
      this.lastPublishedCount = curCount
      for (const fn of this.countListeners) {
        fn()
      }
    }
  }

  dispose(): void {
    this.disposed = true
    this.stopTimers()
    if (this.hostPollId !== null) {
      clearInterval(this.hostPollId)
      this.hostPollId = null
    }
    this.listeners.clear()
    this.countListeners.clear()
  }
}
