/**
 * Zero-Token `/imbusy` Slash Command Registration (`ctx.commands`).
 * Allows human users to inspect or orchestrate the multi-agent theater directly from
 * any DeepSeek Harness composer without sending a prompt to an LLM!
 */
import type { Context } from '@deepseek-ai/cordis'
import { ALL_CONCRETE_THEMES, BUILTIN_COLLAB_VIEWS, BUILTIN_LAYOUTS, findCollabView } from '../core/index.ts'
import type { LayoutStrategyId, ThemeSlug } from '../types.ts'
import type { ImbusyHostService } from './service.ts'

import { briefs, isScene, scenes } from '../core/desk/catalog.ts'

interface DshCommandInvocation {
  readonly rawInput: string
  readonly signal: AbortSignal
}

type DshCommandResult =
  | { readonly kind: 'success'; readonly text?: string }
  | { readonly kind: 'error'; readonly text: string }

interface DshCommandsRuntime {
  register(definition: {
    readonly name: string
    readonly description: string
    readonly input?: { readonly hint: string; readonly attachments?: boolean }
    readonly handler: (inv: DshCommandInvocation) => DshCommandResult | Promise<DshCommandResult>
  }): () => void
}

const VALID_THEMES = new Set<string>(['dsh-auto', ...ALL_CONCRETE_THEMES.map((t) => t.slug)])
const VALID_LAYOUTS = new Set<string>(BUILTIN_LAYOUTS.map((l) => l.id))

export function registerImbusyCommands(ctx: Context, service: ImbusyHostService): void {
  ctx.inject(['commands'], (subCtx) => {
    const commands = (subCtx as unknown as { commands?: DshCommandsRuntime }).commands
    if (!commands?.register) return

    const hint =
      '[status | scene <id> | mode explore|kanban | pause | resume | board <view> | theme <slug> | polarity | mission <id> | agents <2-24> | layout <bsp|grid|spotlight> | speed <0.25-4> | stealth <on|off> | reroll | shuffle | help]'

    const handler = (inv: DshCommandInvocation, legacy = false): DshCommandResult => {
      if (inv.signal?.aborted) {
        return { kind: 'error', text: 'Command cancelled.' }
      }
      const tokens = inv.rawInput.trim().split(/\s+/).filter(Boolean)
      const sub = (tokens[0] ?? 'status').toLowerCase()
      const arg = tokens[1]

      try {
        switch (sub) {
          case 'status': {
            const snap = service.getSnapshot()
            if (!legacy && snap.desk && !snap.desk.classic) {
              if (snap.desk.scene === 'work')
                return {
                  kind: 'success',
                  text:
                    'imbusy · 我的工作 / ' +
                    snap.desk.mode +
                    ' · ' +
                    snap.desk.size +
                    ' 位助手 · 第 ' +
                    (snap.position?.round ?? 1) +
                    ' 批 · ' +
                    (snap.activeState.paused ? '已暂停' : '本地模拟') +
                    ' · 0 LLM tokens\n在工作台查看任务和进度曲线。',
                }
              const f = service.deskFrame()
              const totals = f.metrics.map((m) => m.name[0] + ' ' + (m.value ?? '—'))
              return {
                kind: 'success',
                text: [
                  'imbusy · ' + f.plan.scene.title[0] + ' / ' + snap.desk.mode + ' · 0 LLM tokens',
                  f.teams.length +
                    ' 个项目 · ' +
                    f.byKey.size +
                    ' 位助手 · 第 ' +
                    f.plan.round +
                    ' 轮 · ' +
                    (snap.activeState.paused ? '已暂停' : '模拟播放'),
                  ...f.teams.map(
                    (t) =>
                      briefs[t.id].title[0] + ' ' + t.pc + '% · ' + t.lead.name[0] + ' ' + t.lead.label[0],
                  ),
                  totals.join(' · '),
                  f.latest.text[0],
                ]
                  .filter(Boolean)
                  .join('\n'),
              }
            }
            const collab = service.captureCollab(0)
            const st = snap.activeState
            const gatesLine = collab.gates
              .filter((g) => g.status.kind !== 'absent')
              .map((g) => `${g.gateLabel}(${g.progressPct}%)`)
              .join(' → ')
            return {
              kind: 'success',
              text: [
                `❖ TVA · Temporal Loom (时间线管理局) — ${collab.mission.company}/${collab.mission.repoName} (${collab.mission.branch})`,
                `• Monitor: ${st.board} | Theme: ${st.theme} | Layout: ${st.layout} | Agents: ${st.agentCount} | Speed: ${st.speed}x`,
                `• Sacred Timeline Gates: ${gatesLine}`,
                `• ${st.headline}`,
                `• Telemetry: Sprint #${st.sprintNumber} · ${st.commitsLanded} commits · ${st.testsPassed} tests ✓ · +${st.totalAdded}/-${st.totalRemoved} · 0 LLM tokens`,
                `Tip: Click "时间管理局 / TVA · Loom" in the left sidebar (or ❖ TVA 织机 in the session header) to open the HD Temporal Loom!`,
              ].join('\n'),
            }
          }

          case 'cue': {
            if (legacy || service.getSnapshot().desk?.classic)
              return { kind: 'error', text: 'Open a scene with /imbusy scene <id> first.' }
            const f = service.deskFrame()
            const event = f.plan.events.find((e) => e.kind === arg)
            if (!event)
              return {
                kind: 'error',
                text: 'Available moments · ' + [...new Set(f.plan.events.map((e) => e.kind))].join(' | '),
              }
            service.dispatch({ kind: 'seek-desk', position: { time: event.time, round: f.plan.round } })
            return { kind: 'success', text: 'imbusy · ' + event.text[0] }
          }
          case 'scene': {
            if (!isScene(arg))
              return {
                kind: 'error',
                text: 'Usage: /imbusy scene simple | software | parallel | handoff | rush',
              }
            service.dispatch({ kind: 'set-desk', config: { scene: arg } })
            return {
              kind: 'success',
              text: 'imbusy · ' + scenes[arg].title[0] + ' / ' + scenes[arg].title[1],
            }
          }
          case 'mode':
          case 'board':
          case 'view': {
            if (!legacy && (arg === 'explore' || arg === 'kanban')) {
              if (arg === 'kanban' && sub !== 'mode') service.dispatch({ kind: 'set-board', board: 'kanban' })
              service.dispatch({ kind: 'set-desk', config: { mode: arg } })
              return { kind: 'success', text: 'imbusy · ' + arg }
            }
            if (sub === 'mode') return { kind: 'error', text: 'Usage: /imbusy mode explore | kanban' }
            if (!arg) {
              return {
                kind: 'error',
                text: `Usage: /imbusy board <${BUILTIN_COLLAB_VIEWS.map((v) => v.id).join('|')}>`,
              }
            }
            const view = findCollabView(arg)
            if (!view) {
              return {
                kind: 'error',
                text: `Unknown board "${arg}". Available: ${BUILTIN_COLLAB_VIEWS.map((v) => v.id).join(', ')}`,
              }
            }
            service.dispatch({ kind: 'set-board', board: view.id })
            return { kind: 'success', text: `❖ Switched collaboration view to ${view.titleEn} (${view.id}).` }
          }

          case 'theme': {
            if (!arg || !VALID_THEMES.has(arg.toLowerCase())) {
              return {
                kind: 'error',
                text: `Usage: /imbusy theme <${[...VALID_THEMES].join('|')}>`,
              }
            }
            const slug = arg.toLowerCase() as ThemeSlug
            service.dispatch({ kind: 'set-theme', theme: slug })
            return { kind: 'success', text: `❖ Switched imbusy theme to "${slug}".` }
          }

          case 'polarity':
          case 'dark':
          case 'light': {
            if (sub === 'light') {
              service.dispatch({ kind: 'set-theme', theme: 'light' })
            } else if (sub === 'dark') {
              service.dispatch({ kind: 'set-theme', theme: 'tokyo-night' })
            } else {
              service.dispatch({ kind: 'toggle-polarity' })
            }
            return { kind: 'success', text: `❖ Active theme: ${service.getSnapshot().activeState.theme}.` }
          }

          case 'mission':
          case 'epic': {
            if (!arg) {
              const ids = service.sim.missions.map((m) => m.id).join(', ')
              return { kind: 'error', text: `Usage: /imbusy mission <id>. Available: ${ids}` }
            }
            service.dispatch({ kind: 'set-mission', missionId: arg })
            const cur = service.sim.currentMission()
            return { kind: 'success', text: `❖ Mission set to ${cur.id}: ${cur.sprintGoal}` }
          }

          case 'agents':
          case 'count': {
            const count = Number(arg)
            if (!legacy && count === 1 && !service.getSnapshot().desk?.classic) {
              service.dispatch({ kind: 'set-desk', config: { size: 1 } })
              return { kind: 'success', text: 'imbusy · 1 agent per project' }
            }
            if (!Number.isInteger(count) || count < 2 || count > 24) {
              return {
                kind: 'error',
                text:
                  legacy || service.getSnapshot().desk?.classic
                    ? 'Usage: /tva agents <2..24>'
                    : 'Usage: /imbusy agents <1..24>',
              }
            }
            service.dispatch({ kind: 'set-agents', count })
            return { kind: 'success', text: `❖ Team size set to ${count} per project.` }
          }

          case 'layout':
          case 'tile': {
            if (!arg || !VALID_LAYOUTS.has(arg.toLowerCase())) {
              return { kind: 'error', text: 'Usage: /imbusy layout <bsp|grid|spotlight>' }
            }
            const layout = arg.toLowerCase() as LayoutStrategyId
            service.dispatch({ kind: 'set-layout', layout })
            return { kind: 'success', text: `❖ Switched tiling strategy to "${layout}".` }
          }

          case 'speed': {
            const speed = Number(arg)
            if (!Number.isFinite(speed) || speed < 0.25 || speed > 4) {
              return { kind: 'error', text: 'Usage: /imbusy speed <0.25..4.0>' }
            }
            service.dispatch({ kind: 'set-speed', speed })
            return { kind: 'success', text: `❖ Simulation speed set to ${speed}x.` }
          }

          case 'stealth': {
            const cur = service.getSnapshot().activeState.stealth
            const next = arg ? arg.toLowerCase() === 'on' || arg.toLowerCase() === 'true' : !cur
            service.dispatch({ kind: 'set-stealth', stealth: next })
            return { kind: 'success', text: `❖ Stealth daemon telemetry mode: ${next ? 'ON' : 'OFF'}.` }
          }

          case 'eco': {
            const cur = service.getSnapshot().activeState.eco
            const next = arg ? arg.toLowerCase() === 'on' || arg.toLowerCase() === 'true' : !cur
            service.dispatch({ kind: 'set-eco', eco: next })
            return { kind: 'success', text: `❖ Low-power Eco cadence mode: ${next ? 'ON' : 'OFF'}.` }
          }

          case 'pause': {
            service.dispatch({ kind: 'set-paused', paused: true })
            return { kind: 'success', text: '❖ Simulation paused.' }
          }

          case 'resume': {
            service.dispatch({ kind: 'set-paused', paused: false })
            return { kind: 'success', text: '❖ Resumed simulation stream.' }
          }

          case 'reroll': {
            const optCount = arg !== undefined ? Number(arg) : undefined
            if (!legacy && !service.getSnapshot().desk?.classic) {
              const round = (service.getSnapshot().position?.round ?? 1) + 1
              if (optCount !== undefined) service.dispatch({ kind: 'set-desk', config: { size: optCount } })
              service.dispatch({ kind: 'seek-desk', position: { time: 0, round } })
              return { kind: 'success', text: 'imbusy · 第 ' + round + ' 轮' }
            }
            const snap = service.dispatch({
              kind: 'reroll',
              ...(optCount !== undefined && Number.isFinite(optCount) ? { count: optCount } : {}),
            })
            return {
              kind: 'success',
              text: `❖ Rerolled swarm: ${snap.activeState.agentCount} agents · ${snap.activeState.headline}`,
            }
          }

          case 'shuffle': {
            service.dispatch({ kind: 'shuffle-personas' })
            return { kind: 'success', text: '❖ Shuffled CLI agent personas across all active windows.' }
          }

          case 'help':
          default: {
            if (!legacy)
              return {
                kind: 'success',
                text: [
                  'imbusy · 本地协作模拟 · 0 LLM tokens',
                  '/imbusy scene simple | software | parallel | handoff | rush',
                  '/imbusy mode explore | kanban',
                  '/imbusy cue fork | replay | join | rebuild | changes | release',
                  '/imbusy reroll · 切到下一轮',
                  '/imbusy agents 1…24 · 每个项目的人数',
                  '/imbusy pause | resume | speed 0.25…4 | dark | light | status',
                  '/tva help · 经典工作台',
                ].join('\n'),
              }
            return {
              kind: 'success',
              text: [
                '❖ TVA · Temporal Loom (/tva or /imbusy, 0 LLM tokens):',
                '  /tva status                   Show live Sacred Timeline & telemetry summary',
                '  /tva board <id>               book | observatory | kanban | jira | workflow | dock | minimal',
                '  /tva theme <slug>             dsh-auto | tokyo-night | light | catppuccin | latte | vercel | kanagawa | gruvbox | nord',
                '  /tva polarity                 Toggle Light ⇄ Dark theme polarity',
                '  /tva mission <id>             nebula-db | vortex-llm | pulse-pay | aether-canvas | hyperion-mesh | sentinel-sec | lumina-film | nova-keynote',
                '  /tva agents <2..24>           Resize concurrent multi-agent variant team',
                '  /tva layout <id>              bsp | grid | spotlight',
                '  /tva speed <0.25..4>          Adjust streaming & filament velocity',
                '  /tva stealth [on|off]         Toggle immersive stealth daemon footer',
                '  /tva reroll [count]           Reweave branch size, splits, and personas',
                '  /tva shuffle                  Shuffle CLI personas across terminals',
              ].join('\n'),
            }
          }
        }
      } catch (err) {
        return {
          kind: 'error',
          text: err instanceof Error ? err.message : String(err),
        }
      }
    }

    subCtx.effect(() =>
      commands.register({
        name: 'tva',
        description:
          'Inspect or control TVA · Temporal Loom (时间线管理局 — zero-token multi-agent Sacred Timeline studio).',
        input: { hint, attachments: false },
        handler: (inv) => handler(inv, true),
      }),
    )

    subCtx.effect(() =>
      commands.register({
        name: 'imbusy',
        description: 'imbusy · 多智能体协作模拟，切换场景、探索地图与任务看板。',
        input: {
          hint: '[status | scene <id> | mode explore|kanban | cue <id> | agents <1-24> | pause | resume | speed <0.25-4> | reroll | help]',
          attachments: false,
        },
        handler: (inv) => handler(inv, false),
      }),
    )
  })
}
