/**
 * Model-Callable Tool (`imbusy_theater`) registered on `ctx.tools`.
 * Conforms strictly to DeepSeek Harness's enforced JSON Schema subset & canonical output contract,
 * automatically supporting Standard mode, Creator mode, and PTC (`await tools.imbusy_theater(...)`).
 */
import type { Context } from '@deepseek-ai/cordis'
import { ALL_CONCRETE_THEMES, BUILTIN_COLLAB_VIEWS, BUILTIN_LAYOUTS } from '../core/index.ts'
import type { CollabViewId, LayoutStrategyId, MissionKind, ThemeSlug } from '../types.ts'
import type { ImbusyHostService } from './service.ts'

import { briefs, ids, type SceneId, type Mode } from '../core/desk/catalog.ts'

interface DshToolRunContext {
  readonly signal: AbortSignal
}

interface DshToolsService {
  register(definition: {
    readonly name: string
    readonly description: string
    readonly parameters: Record<string, unknown>
    readonly output: {
      readonly schema: Record<string, unknown>
      render(args: unknown, value: unknown): { readonly type: 'text'; readonly text: string }[]
    }
    execute(args: unknown, exec: DshToolRunContext): Promise<unknown>
  }): () => void
}

interface ImbusyToolArgs {
  readonly action: 'status' | 'configure' | 'step' | 'reroll' | 'shuffle_personas' | 'add_custom_mission'
  readonly scene?: SceneId
  readonly mode?: Mode
  readonly board?: CollabViewId
  readonly theme?: ThemeSlug
  readonly missionId?: string
  readonly layout?: LayoutStrategyId
  readonly agentCount?: number
  readonly speed?: number
  readonly stealth?: boolean
  readonly eco?: boolean
  readonly paused?: boolean
  readonly stepMs?: number
  readonly customMission?: {
    readonly id: string
    readonly kind?: MissionKind
    readonly ticketPrefix?: string
    readonly company?: string
    readonly repoName?: string
    readonly branch?: string
    readonly sprintGoal: string
    readonly milestones?: readonly string[]
    readonly artifacts?: readonly string[]
  }
}

interface ImbusyToolCanonicalOutput {
  readonly action: string
  readonly revision: number
  readonly board: string
  readonly theme: string
  readonly layout: string
  readonly missionId: string
  readonly repo: string
  readonly branch: string
  readonly sprintGoal: string
  readonly agentCount: number
  readonly speed: number
  readonly paused: boolean
  readonly stealth: boolean
  readonly sprintNumber: number
  readonly commitsLanded: number
  readonly testsPassed: number
  readonly headline: string
  readonly gates: readonly {
    readonly gate: string
    readonly status: string
    readonly lead: string
    readonly progressPct: number
  }[]
}

export function registerImbusyTools(ctx: Context, service: ImbusyHostService): void {
  ctx.inject(['tools'], (subCtx) => {
    const tools = (subCtx as unknown as { tools?: DshToolsService }).tools
    if (!tools?.register) return

    subCtx.effect(() =>
      tools.register({
        name: 'imbusy_theater',
        description:
          'Inspect or configure the local imbusy simulation. Use scene and mode for the desktop workspace. No real tasks are run.',
        parameters: {
          type: 'object',
          additionalProperties: false,
          required: ['action'],
          properties: {
            action: {
              type: 'string',
              enum: ['status', 'configure', 'step', 'reroll', 'shuffle_personas', 'add_custom_mission'],
              description: 'Operation to perform on the imbusy multi-agent theater.',
            },
            scene: { type: 'string', enum: ids, description: 'Run an offline demo in the imbusy workspace.' },
            mode: {
              type: 'string',
              enum: ['explore', 'kanban'],
              description: 'View the same work on a map or task board.',
            },
            board: {
              type: 'string',
              enum: BUILTIN_COLLAB_VIEWS.map((v) => v.id),
              description: 'Legacy studio only. Use mode for desktop demos.',
            },
            theme: {
              type: 'string',
              enum: ['dsh-auto', ...ALL_CONCRETE_THEMES.map((t) => t.slug)],
              description: 'Color theme slug (supports light, dark, and dsh-auto).',
            },
            missionId: {
              type: 'string',
              description: 'Mission epic id (e.g. nebula-db, vortex-llm, lumina-film, nova-keynote).',
            },
            layout: {
              type: 'string',
              enum: BUILTIN_LAYOUTS.map((l) => l.id),
              description: 'Viewport tiling strategy (bsp, grid, spotlight).',
            },
            agentCount: {
              type: 'integer',
              description: 'Simulated agents per project, 1 to 24. Classic studio requires 2 to 24.',
            },
            speed: {
              type: 'number',
              description: 'Playback speed multiplier (0.25 to 4.0).',
            },
            stealth: {
              type: 'boolean',
              description: 'Enable or disable Stealth daemon footer mode.',
            },
            eco: {
              type: 'boolean',
              description: 'Enable or disable low-power Eco frame cadence.',
            },
            paused: {
              type: 'boolean',
              description: 'Pause or resume the simulation stream.',
            },
            stepMs: {
              type: 'integer',
              description: 'Move the playhead forward by this many milliseconds.',
            },
            customMission: {
              type: 'object',
              additionalProperties: false,
              required: ['id', 'sprintGoal'],
              properties: {
                id: { type: 'string', description: 'Unique slug for the custom mission.' },
                kind: { type: 'string', enum: ['engineering', 'multimodal-studio'] },
                ticketPrefix: { type: 'string', description: '3-4 letter Jira ticket prefix.' },
                company: { type: 'string' },
                repoName: { type: 'string' },
                branch: { type: 'string' },
                sprintGoal: { type: 'string' },
                milestones: { type: 'array', items: { type: 'string' } },
                artifacts: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
        output: {
          schema: {
            type: 'object',
            additionalProperties: false,
            required: [
              'action',
              'revision',
              'board',
              'theme',
              'layout',
              'missionId',
              'repo',
              'branch',
              'sprintGoal',
              'agentCount',
              'speed',
              'paused',
              'stealth',
              'sprintNumber',
              'commitsLanded',
              'testsPassed',
              'headline',
              'gates',
            ],
            properties: {
              action: { type: 'string' },
              revision: { type: 'integer' },
              board: { type: 'string' },
              theme: { type: 'string' },
              layout: { type: 'string' },
              missionId: { type: 'string' },
              repo: { type: 'string' },
              branch: { type: 'string' },
              sprintGoal: { type: 'string' },
              agentCount: { type: 'integer' },
              speed: { type: 'number' },
              paused: { type: 'boolean' },
              stealth: { type: 'boolean' },
              sprintNumber: { type: 'integer' },
              commitsLanded: { type: 'integer' },
              testsPassed: { type: 'integer' },
              headline: { type: 'string' },
              gates: {
                type: 'array',
                items: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['gate', 'status', 'lead', 'progressPct'],
                  properties: {
                    gate: { type: 'string' },
                    status: { type: 'string' },
                    lead: { type: 'string' },
                    progressPct: { type: 'integer' },
                  },
                },
              },
            },
          },
          render(_args, rawVal) {
            const v = rawVal as ImbusyToolCanonicalOutput
            const gateSummary = v.gates.map((g) => `${g.gate}:${g.status}(${g.progressPct}%)`).join(' → ')
            const text = [
              `[imbusy_theater:${v.action}] ${v.repo}@${v.branch} — ${v.sprintGoal}`,
              `View=${v.board} | Theme=${v.theme} | Layout=${v.layout} | Agents=${v.agentCount} | Speed=${v.speed}x`,
              `Gates: ${gateSummary}`,
              `Headline: ${v.headline}`,
            ].join('\n')
            return [{ type: 'text', text }]
          },
        },
        async execute(rawArgs, exec): Promise<ImbusyToolCanonicalOutput> {
          exec?.signal?.throwIfAborted?.()
          const args = rawArgs as ImbusyToolArgs

          if (args.action === 'configure') {
            if (args.board !== undefined) service.dispatch({ kind: 'set-board', board: args.board })
            if (args.scene || args.mode)
              service.dispatch({ kind: 'set-desk', config: { scene: args.scene, mode: args.mode } })
            if (args.theme !== undefined) service.dispatch({ kind: 'set-theme', theme: args.theme })
            if (args.missionId !== undefined)
              service.dispatch({ kind: 'set-mission', missionId: args.missionId })
            if (args.layout !== undefined) service.dispatch({ kind: 'set-layout', layout: args.layout })
            if (args.agentCount !== undefined) {
              const classic = service.getSnapshot().desk?.classic
              if (
                !Number.isInteger(args.agentCount) ||
                args.agentCount < (classic ? 2 : 1) ||
                args.agentCount > 24
              ) {
                throw new Error(
                  classic ? 'agentCount must be between 2 and 24.' : 'agentCount must be between 1 and 24.',
                )
              }
              if (classic) service.dispatch({ kind: 'set-agents', count: args.agentCount })
              else service.dispatch({ kind: 'set-desk', config: { size: args.agentCount } })
            }
            if (args.speed !== undefined) {
              if (!Number.isFinite(args.speed) || args.speed < 0.25 || args.speed > 4) {
                throw new Error('speed must be between 0.25 and 4.0.')
              }
              service.dispatch({ kind: 'set-speed', speed: args.speed })
            }
            if (args.stealth !== undefined) service.dispatch({ kind: 'set-stealth', stealth: args.stealth })
            if (args.eco !== undefined) service.dispatch({ kind: 'set-eco', eco: args.eco })
            if (args.paused !== undefined) service.dispatch({ kind: 'set-paused', paused: args.paused })
          } else if (args.action === 'reroll') {
            if (!service.getSnapshot().desk?.classic) {
              const round = (service.getSnapshot().position?.round ?? 1) + 1
              if (args.agentCount !== undefined)
                service.dispatch({ kind: 'set-desk', config: { size: args.agentCount } })
              service.dispatch({ kind: 'seek-desk', position: { round, time: 0 } })
            } else
              service.dispatch({
                kind: 'reroll',
                ...(args.agentCount !== undefined ? { count: args.agentCount } : {}),
              })
          } else if (args.action === 'shuffle_personas') {
            service.dispatch({ kind: 'shuffle-personas' })
          } else if (args.action === 'step') {
            const stepMs = Math.max(16, Math.min(30000, args.stepMs ?? 1200))
            if (!service.getSnapshot().desk?.classic) {
              const snap = service.getSnapshot()
              if (snap.desk?.scene === 'work') {
                // A local checklist has no copy on the server. The renderer
                // clamps a remote step at the batch boundary.
                service.dispatch({
                  kind: 'seek-desk',
                  position: { round: snap.position!.round, time: snap.position!.time + stepMs },
                })
              } else {
                const f = service.deskFrame()
                service.dispatch({
                  kind: 'seek-desk',
                  position: { time: Math.min(f.time + stepMs, f.plan.duration - 1), round: f.plan.round },
                })
              }
            } else
              for (let elapsed = 0; elapsed < stepMs; elapsed += 100) {
                exec?.signal?.throwIfAborted?.()
                service.step(Math.min(100, stepMs - elapsed))
              }
          } else if (args.action === 'add_custom_mission') {
            if (!args.customMission) {
              throw new Error('customMission object is required when action is "add_custom_mission".')
            }
            service.dispatch({
              kind: 'add-custom-mission',
              mission: {
                id: args.customMission.id,
                kind: args.customMission.kind ?? 'engineering',
                ticketPrefix: args.customMission.ticketPrefix ?? 'CST',
                company: args.customMission.company ?? 'CustomStudio',
                repoName: args.customMission.repoName ?? 'workspace',
                branch: args.customMission.branch ?? 'main',
                sprintGoal: args.customMission.sprintGoal,
                milestones: args.customMission.milestones ?? ['Deliver verified mainline convergence'],
                artifacts: args.customMission.artifacts ?? ['src/index.ts'],
              },
            })
          }

          const snap = service.getSnapshot()
          if (snap.desk && !snap.desk.classic) {
            if (snap.desk.scene === 'work')
              return {
                action: args.action,
                revision: snap.revision,
                board: snap.desk.mode ?? 'explore',
                theme: snap.activeState.theme,
                layout: 'workspace',
                missionId: 'work',
                repo: 'imbusy/work',
                branch: 'demo',
                sprintGoal: 'Private simulation',
                agentCount: snap.desk.size ?? 1,
                speed: snap.activeState.speed,
                paused: snap.activeState.paused,
                stealth: false,
                sprintNumber: snap.position?.round ?? 1,
                commitsLanded: 0,
                testsPassed: 0,
                headline: 'My work · Details are available only in the local workspace.',
                gates: [],
              }
            const frame = service.deskFrame()
            const scene = frame.plan.scene
            return {
              action: args.action,
              revision: snap.revision,
              board: snap.desk.mode ?? 'explore',
              theme: snap.activeState.theme,
              layout: 'workspace',
              missionId: scene.id,
              repo: 'imbusy/' + scene.id,
              branch: 'demo',
              sprintGoal: scene.objective[1],
              agentCount: frame.byKey.size,
              speed: snap.activeState.speed,
              paused: snap.activeState.paused,
              stealth: false,
              sprintNumber: frame.plan.round,
              commitsLanded: 0,
              testsPassed: frame.teams.filter((t) => t.status === 'done').length,
              headline: frame.latest.text[1],
              gates: frame.teams.map((t) => ({
                gate: briefs[t.id].title[1],
                status: t.status,
                lead: t.lead.name[1],
                progressPct: t.pc,
              })),
            }
          }
          const collab = service.captureCollab(0)
          return {
            action: args.action,
            revision: snap.revision,
            board: snap.activeState.board,
            theme: snap.activeState.theme,
            layout: snap.activeState.layout,
            missionId: snap.activeState.missionId,
            repo: `${collab.mission.company}/${collab.mission.repoName}`,
            branch: collab.mission.branch,
            sprintGoal: collab.mission.sprintGoal,
            agentCount: snap.activeState.agentCount,
            speed: snap.activeState.speed,
            paused: snap.activeState.paused,
            stealth: snap.activeState.stealth,
            sprintNumber: snap.activeState.sprintNumber,
            commitsLanded: snap.activeState.commitsLanded,
            testsPassed: snap.activeState.testsPassed,
            headline: snap.activeState.headline,
            gates: collab.gates
              .filter((g) => g.status.kind !== 'absent')
              .map((g) => ({
                gate: g.gateLabel,
                status: g.status.kind,
                lead: g.leadSlot !== null ? `#${String(g.leadSlot).padStart(2, '0')} ${g.leadHandle}` : '-',
                progressPct: g.progressPct,
              })),
          }
        },
      }),
    )
  })
}
