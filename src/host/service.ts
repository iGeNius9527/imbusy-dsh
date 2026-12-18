/**
 * `ImbusyHostService` (`ctx.imbusy`) + Transport-Independent Exact-Route Connection Bridge.
 *
 * Exposes `ctx.imbusy` to other Cordis plugins, slash commands, and tools, while
 * registering exact `/api/imbusy-dsh/get-state` & `/api/imbusy-dsh/dispatch` Fetch routes
 * via `ctx.connection.fetch.register(...)`.
 *
 * Why `connection.fetch.register` instead of `connection.rpc.intercept` or `connection.rpc.handle`:
 * - `rpc.intercept('/api', ...)` occupies the single shared `/api` interceptor slot reserved
 *   exclusively for `@deepseek-ai/dsh-api-gateway`.
 * - `rpc.handle('/imbusy', ...)` requires direct root `webServer` visibility, which fails when
 *   `webServer` runs inside an isolated carrier scope or in shell-backed desktop carriers.
 * - `fetch.register({ path: '/api/imbusy-dsh/...', ... })` composes natively ahead of `/api`
 *   across BOTH `dsh web` (HTTP) and `DeepSeek Harness.app` (Desktop Electron) with zero
 *   conflict against `@deepseek-ai/dsh-api-gateway`!
 */
import { Service, type Context } from '@deepseek-ai/cordis'
import {
  RPC_CHANNEL,
  RPC_DISPATCH,
  RPC_GET_STATE,
  type CollabViewId,
  type HostBridgeSnapshot,
  type ImbusyConfig,
  type LayoutStrategyId,
  type RemoteTheaterCommand,
  type ThemeSlug,
  type WorkspaceRepoIdentity,
} from '../types.ts'
import {
  applyWorkspaceDisguise,
  builtinMissions,
  captureCollabSnapshot,
  findCollabView,
  findPersonaIndex,
  HARD_MAX_AGENTS,
  MIN_DEFAULT_AGENTS,
  normalizeCustomMission,
  resolveThemePalette,
  Simulation,
  type CollabSnapshot,
} from '../core/index.ts'
import { clipSize, isScene, scenes } from '../core/desk/catalog.ts'
import { frameAt } from '../core/desk/frame.ts'
import { planRound } from '../core/desk/plan.ts'
import type { DeskConfig, DeskPosition } from '../types.ts'
import { detectWorkspaceRepo } from './workspace-git.ts'

interface DshConnectionFetchRoute {
  readonly path: string
  readonly methods: readonly ('GET' | 'HEAD' | 'POST')[]
  readonly requestBody: 'buffered' | 'streaming'
  readonly fetch: (request: Request) => Promise<Response>
}

/** Minimal structural shape of DSH's `ctx.connection` used for exact-route RPC bridging. */
interface DshHostConnectionLike {
  readonly fetch?: {
    register(route: DshConnectionFetchRoute): () => Promise<void>
  }
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    imbusy: ImbusyHostService
  }
  interface Events {
    'imbusy/state-changed'(snapshot: HostBridgeSnapshot): void
  }
}

export class ImbusyHostService extends Service {
  readonly config: ImbusyConfig
  readonly workspaceRepo: WorkspaceRepoIdentity
  readonly sim: Simulation

  private desk: Required<DeskConfig>
  private position: DeskPosition = { round: 1, time: 0 }
  private recent: { seq: number; command: RemoteTheaterCommand }[] = []
  private board: CollabViewId
  private theme: ThemeSlug
  private lastDarkTheme: Exclude<ThemeSlug, 'dsh-auto'> = 'tokyo-night'
  private lastLightTheme: Exclude<ThemeSlug, 'dsh-auto'> = 'light'
  private layout: LayoutStrategyId
  private speed: number
  private paused = false
  private stealth: boolean
  private eco: boolean
  private revision = 1
  private commandSeq = 0
  private lastCommand: { readonly seq: number; readonly command: RemoteTheaterCommand } | undefined

  constructor(ctx: Context, config: ImbusyConfig, cwd?: string) {
    super(ctx, 'imbusy')
    this.config = config
    this.workspaceRepo = config.useWorkspaceRepo
      ? detectWorkspaceRepo(cwd)
      : { detected: false, repoName: '', branch: '' }
    const scene = config.defaultScene ?? 'rush'
    this.desk = {
      scene,
      mode: config.defaultMode ?? (scene === 'software' ? 'kanban' : 'explore'),
      size: config.defaultTeamSize || scenes[scene].size,
      classic: false,
    }

    let missions = [...builtinMissions(), ...config.customMissions.map((m) => normalizeCustomMission(m))]
    if (config.useWorkspaceRepo && this.workspaceRepo.repoName) {
      missions = applyWorkspaceDisguise(missions, this.workspaceRepo.repoName, this.workspaceRepo.branch)
    }

    const missionIdx = Math.max(
      0,
      missions.findIndex((m) => m.id.toLowerCase() === config.defaultMission.toLowerCase()),
    )

    const allowedPersonas = config.allowedPersonas
      .map((p) => findPersonaIndex(p))
      .filter((idx): idx is number => idx !== undefined)

    this.sim = new Simulation({
      initialCount: config.defaultAgents,
      missions,
      missionIdx,
      allowedPersonas,
    })

    this.board = config.defaultBoard
    this.theme = config.defaultTheme
    if (config.defaultTheme !== 'dsh-auto') {
      const pal = resolveThemePalette(config.defaultTheme)
      if (pal.isLight) this.lastLightTheme = pal.slug
      else this.lastDarkTheme = pal.slug
    }
    this.layout = config.defaultLayout
    this.speed = config.speedMultiplier
    this.stealth = config.stealthMode
    this.eco = config.ecoMode

    this.mountOptionalConnectionBridge()
  }

  private mountOptionalConnectionBridge(): void {
    // Use child `ctx.inject(['connection'], ...)` so headless profiles without a Web/Desktop
    // connection carrier remain 100% ACTIVE and never stall in PENDING.
    this.ctx.inject(['connection'], (subCtx) => {
      const conn = (subCtx as unknown as { connection?: DshHostConnectionLike }).connection
      if (!conn?.fetch?.register) return

      const registerExactRpcEndpoint = (expectedEndpoint: string) => {
        const path = `${RPC_CHANNEL}/${expectedEndpoint}`
        return conn.fetch!.register({
          path,
          methods: ['POST'],
          requestBody: 'buffered',
          fetch: (request) => this.handleExactRpcFetch(expectedEndpoint, request),
        })
      }

      subCtx.effect(() => {
        const disposeGetState = registerExactRpcEndpoint(RPC_GET_STATE)
        const disposeDispatch = registerExactRpcEndpoint(RPC_DISPATCH)
        return () => {
          void disposeGetState()
          void disposeDispatch()
        }
      })
    })
  }

  private async handleExactRpcFetch(expectedEndpoint: string, request: Request): Promise<Response> {
    const mediaType = request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase()
    if (mediaType !== 'application/json') {
      return new Response('content type must be application/json', { status: 415 })
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return new Response('body is not JSON', { status: 400 })
    }

    const env = body as {
      readonly type?: unknown
      readonly rpcId?: unknown
      readonly method?: unknown
      readonly payload?: unknown
    } | null

    const rpcId = typeof env?.rpcId === 'string' && env.rpcId.length > 0 ? env.rpcId : 'invalid-request'

    if (
      !env ||
      typeof env !== 'object' ||
      env.type !== 'client-request' ||
      typeof env.rpcId !== 'string' ||
      env.rpcId.length === 0 ||
      typeof env.method !== 'string'
    ) {
      return Response.json({
        type: 'server-response',
        rpcId,
        result: {
          ok: false,
          error: {
            code: 'gateway/bad-request',
            message: 'invalid client-request message',
            details: { issues: [] },
          },
        },
      })
    }

    if (env.method !== expectedEndpoint) {
      return Response.json({
        type: 'server-response',
        rpcId,
        result: {
          ok: false,
          error: {
            code: 'gateway/bad-request',
            message: `method ${JSON.stringify(env.method)} does not match endpoint ${JSON.stringify(expectedEndpoint)}`,
            details: { issues: [] },
          },
        },
      })
    }

    if (request.signal?.aborted) {
      return Response.json({
        type: 'server-response',
        rpcId,
        result: {
          ok: false,
          error: { code: 'imbusy/aborted', message: 'Request aborted', details: {} },
        },
      })
    }

    if (expectedEndpoint === RPC_GET_STATE) {
      // Piggyback the visible playhead on the normal command poll. Never accept
      // a stale playhead from a client that missed a scene change or seek.
      const data = env.payload as { args?: unknown } | undefined
      const report = (data?.args ?? data) as
        | { desk?: DeskConfig; position?: DeskPosition; seq?: number }
        | undefined
      if (
        report?.seq === this.commandSeq &&
        report.desk?.scene === this.desk.scene &&
        report.desk.size === this.desk.size &&
        this.validPosition(report.position)
      ) {
        this.position = { round: report.position.round, time: report.position.time }
      }
      return Response.json({
        type: 'server-response',
        rpcId,
        result: { ok: true, value: this.getSnapshot() },
      })
    }

    if (expectedEndpoint === RPC_DISPATCH) {
      try {
        const cmd = this.parseRemoteCommand(env.payload)
        const snap = this.dispatch(cmd)
        return Response.json({
          type: 'server-response',
          rpcId,
          result: { ok: true, value: snap },
        })
      } catch (err) {
        return Response.json({
          type: 'server-response',
          rpcId,
          result: {
            ok: false,
            error: {
              code: 'imbusy/invalid-command',
              message: err instanceof Error ? err.message : String(err),
              details: {},
            },
          },
        })
      }
    }

    return Response.json({
      type: 'server-response',
      rpcId,
      result: {
        ok: false,
        error: {
          code: 'imbusy/unknown-endpoint',
          message: `Unknown endpoint ${expectedEndpoint}`,
          details: {},
        },
      },
    })
  }

  private parseRemoteCommand(raw: unknown): RemoteTheaterCommand {
    const unwrapped =
      typeof raw === 'object' &&
      raw !== null &&
      'args' in raw &&
      typeof (raw as { args: unknown }).args === 'object'
        ? (raw as { args: unknown }).args
        : raw
    if (typeof unwrapped !== 'object' || unwrapped === null || !('kind' in unwrapped)) {
      throw new Error('Expected command object with a string "kind" field.')
    }
    return unwrapped as RemoteTheaterCommand
  }

  private validPosition(p?: DeskPosition): p is DeskPosition {
    return (
      !!p &&
      Number.isInteger(p.round) &&
      p.round > 0 &&
      p.round <= 0xffffffff &&
      Number.isFinite(p.time) &&
      p.time >= 0 &&
      p.time < 1e7
    )
  }

  deskFrame() {
    if (this.desk.scene === 'work')
      throw new Error('Use the timeline in My work to inspect the private simulation.')
    const plan = planRound(this.desk.scene, this.position.round, this.desk.size)
    return frameAt(plan, this.position.time)
  }

  captureCollab(focusedIdx = 0): CollabSnapshot {
    return captureCollabSnapshot(this.sim, focusedIdx)
  }

  step(dtMs: number): CollabSnapshot {
    if (!this.paused && dtMs > 0) {
      this.sim.tick(Math.round(dtMs * this.speed))
      this.revision += 1
    }
    return this.captureCollab(0)
  }

  getSnapshot(): HostBridgeSnapshot {
    const collab = this.captureCollab(0)
    return {
      revision: this.revision,
      desk: this.desk,
      position: this.position,
      recent: [...this.recent],
      config: this.config,
      workspaceRepo: this.workspaceRepo,
      activeState: {
        agentCount: this.sim.workers.length,
        board: this.board,
        theme: this.theme,
        missionId: this.sim.currentMission().id,
        layout: this.layout,
        speed: this.speed,
        paused: this.paused,
        stealth: this.stealth,
        eco: this.eco,
        sprintNumber: collab.sprintNumber,
        commitsLanded: collab.commitsLanded,
        testsPassed: collab.testsPassed,
        totalAdded: collab.totalAdded,
        totalRemoved: collab.totalRemoved,
        headline: collab.headline,
      },
      ...(this.lastCommand ? { lastCommand: this.lastCommand } : {}),
    }
  }

  dispatch(command: RemoteTheaterCommand): HostBridgeSnapshot {
    switch (command.kind) {
      case 'seek-desk':
        if (!this.validPosition(command.position)) throw new Error('Invalid playhead')
        this.position = { time: command.position.time, round: command.position.round }
        break
      case 'set-desk': {
        const { scene, mode, size, classic } = command.config
        if (scene !== undefined && scene !== 'work' && !isScene(scene)) throw new Error('Unknown scene')
        if (mode !== undefined && mode !== 'explore' && mode !== 'kanban')
          throw new Error('Unknown display mode')
        if (size !== undefined && (!Number.isInteger(size) || clipSize(size) !== size))
          throw new Error('Team size must be 1…24')
        if (classic !== undefined && typeof classic !== 'boolean') throw new Error('Invalid workspace type')
        if (!scene && this.desk.scene === 'work' && size !== undefined && size !== this.desk.size)
          throw new Error('Edit the checklist in My work to change its size.')
        const changed = scene && scene !== this.desk.scene
        if (changed || (size !== undefined && size !== this.desk.size)) this.position = { round: 1, time: 0 }
        this.desk = {
          scene: scene ?? this.desk.scene,
          mode: mode ?? (changed ? (scene === 'software' ? 'kanban' : 'explore') : this.desk.mode),
          size: size ?? (changed ? (scene === 'work' ? 5 : scenes[scene].size) : this.desk.size),
          classic: classic ?? false,
        }
        break
      }
      case 'set-board': {
        const view = findCollabView(command.board)
        if (!view) throw new Error(`Unknown collaboration board: ${command.board}`)
        this.desk = { ...this.desk, classic: true }
        this.board = view.id
        break
      }
      case 'set-theme': {
        this.theme = command.theme
        if (command.theme !== 'dsh-auto') {
          const pal = resolveThemePalette(command.theme)
          if (pal.isLight) this.lastLightTheme = pal.slug
          else this.lastDarkTheme = pal.slug
        }
        break
      }
      case 'toggle-polarity': {
        const cur = resolveThemePalette(this.theme)
        this.theme = cur.isLight ? this.lastDarkTheme : this.lastLightTheme
        break
      }
      case 'set-mission': {
        if (!this.sim.selectMissionById(command.missionId)) {
          const exists = this.sim.missions.some((m) => m.id.toLowerCase() === command.missionId.toLowerCase())
          if (!exists) {
            throw new Error(`Unknown mission: ${command.missionId}`)
          }
        }
        this.desk = { ...this.desk, classic: true }
        break
      }
      case 'set-layout': {
        this.layout = command.layout
        break
      }
      case 'set-agents': {
        if (!Number.isFinite(command.count)) throw new Error('Invalid team size')
        const target = Math.max(MIN_DEFAULT_AGENTS, Math.min(HARD_MAX_AGENTS, Math.round(command.count)))
        if (!this.desk.classic && this.desk.scene === 'work')
          throw new Error('Edit the checklist in My work to change its size.')
        this.sim.setTeamSize(target)
        if (!this.desk.classic && this.desk.size !== target) {
          this.desk = { ...this.desk, size: target }
          this.position = { round: 1, time: 0 }
        }
        break
      }
      case 'set-speed': {
        if (!Number.isFinite(command.speed)) throw new Error('Invalid speed')
        this.speed = Math.max(0.25, Math.min(4, command.speed))
        break
      }
      case 'set-paused': {
        this.paused = Boolean(command.paused)
        break
      }
      case 'set-stealth': {
        this.stealth = Boolean(command.stealth)
        break
      }
      case 'set-eco': {
        this.eco = Boolean(command.eco)
        break
      }
      case 'reroll': {
        const nextCount =
          command.count !== undefined
            ? Math.max(MIN_DEFAULT_AGENTS, Math.min(HARD_MAX_AGENTS, Math.round(command.count)))
            : this.sim.rng.rangeInclusive(4, 18)
        this.sim.respawnTeam(nextCount)
        break
      }
      case 'shuffle-personas': {
        this.sim.randomizeAllPersonas()
        break
      }
      case 'add-custom-mission': {
        const normalized = normalizeCustomMission(command.mission)
        this.desk = { ...this.desk, classic: true }
        const existingIdx = this.sim.missions.findIndex((m) => m.id === normalized.id)
        if (existingIdx >= 0) {
          this.sim.missions[existingIdx] = normalized
          this.sim.selectMission(existingIdx)
        } else {
          this.sim.missions.push(normalized)
          this.sim.selectMission(this.sim.missions.length - 1)
        }
        break
      }
      default:
        throw new Error('Unknown imbusy command')
    }

    this.commandSeq += 1
    this.revision += 1
    this.lastCommand = {
      seq: this.commandSeq,
      command: command.kind === 'set-desk' ? { kind: 'set-desk', config: this.desk } : command,
    }
    this.recent.push(this.lastCommand)
    if (this.recent.length > 16) this.recent.shift()
    const snap = this.getSnapshot()
    this.ctx.emit('imbusy/state-changed', snap)
    return snap
  }
}
