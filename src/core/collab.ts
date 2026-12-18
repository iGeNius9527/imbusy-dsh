/**
 * Unified UI-Agnostic Collaboration Projection Bus (`CollabSnapshot`)
 * & Three Orthogonal Management Lenses:
 *   1. Story-Tree / Temporal Loom (`book`, `observatory`, `dock`)
 *   2. Task / Jira Issue Management (`kanban`, `jira` via `projectTaskTickets`)
 *   3. Workflow / Dataflow Pipeline (`workflow` via `projectWorkflowColumns`)
 *   4. Pure Swarm Viewport (`minimal`)
 */
import type { AgentModality, CollabPerspective, CollabViewId, PipelineStage } from '../types.ts'
import type { ConvergenceBundle, GateTriggerRecord, InFlightPacket } from './bus.ts'
import type { GateHudSummary } from './dag.ts'
import { shortFilename, stageStudioShortName, type ModalityTelemetry } from './modality.ts'
import type { MissionSpec } from './missions.ts'
import type { RgbColor } from './personas.ts'
import type { Simulation } from './simulation.ts'
import type { AgentPhase, TranscriptRow } from './worker.ts'

export type FlowLane = 'blocked' | 'in-progress' | 'verifying-handoff' | 'merged-done'

export const ALL_FLOW_LANES: readonly FlowLane[] = [
  'blocked',
  'in-progress',
  'verifying-handoff',
  'merged-done',
]

export type NodeLifecycle =
  | {
      readonly kind: 'blocked'
      readonly onGate: string
      readonly blockerIdx: number
      readonly blockerSlot: number
      readonly blockerHandle: string
      readonly expectedArtifact: string
      readonly upstreamReach: number
    }
  | {
      readonly kind: 'receiving'
      readonly fromGate: string
      readonly fromIdx: number
      readonly fromSlot: number
      readonly fromHandle: string
      readonly artifact: string
      readonly transferReach: number
    }
  | {
      readonly kind: 'working'
      readonly isKeyGate: boolean
      readonly downstreamBlocked: number
      readonly reach: number
      readonly isFinishingSprint: boolean
    }
  | {
      readonly kind: 'completed'
      readonly artifact: string
      readonly unlockedCount: number
    }

export interface CollabNode {
  readonly index: number
  readonly slotId: number
  readonly ticketKey: string
  readonly handle: string
  readonly roleTitle: string
  readonly stage: PipelineStage
  readonly gateLabel: string
  readonly topologicalDepth: number
  readonly logicalDistanceToMain: number
  readonly isWaveGatekeeper: boolean

  readonly modality: AgentModality
  readonly telemetry: ModalityTelemetry
  readonly personaIdx: number
  readonly personaId: string
  readonly personaName: string
  readonly cliCmd: string
  readonly glyph: string
  readonly model: string
  readonly accent: RgbColor
  readonly secondary: RgbColor

  readonly activeFile: string
  readonly shortFile: string
  readonly phase: AgentPhase
  readonly spinner: string
  readonly diffAdded: number
  readonly diffRemoved: number
  readonly contextPct: number
  readonly tokensK: number
  readonly sessionCode: string
  readonly pulseMs: number
  readonly isFocused: boolean

  readonly lifecycle: NodeLifecycle
  readonly lane: FlowLane
  readonly rows: readonly TranscriptRow[]
  readonly activeStreaming: { readonly row: TranscriptRow; readonly revealedChars: number } | null
}

export type EdgeFlowState =
  | { readonly kind: 'dormant' }
  | {
      readonly kind: 'growing'
      readonly reach: number
      readonly isKeyGate: boolean
      readonly isFinishing: boolean
    }
  | { readonly kind: 'sprinting'; readonly reach: number; readonly artifact: string }
  | { readonly kind: 'locked' }

export interface CausalEdge {
  readonly fromIdx: number
  readonly toIdx: number | null
  readonly stage: PipelineStage
  readonly payloadModality: AgentModality
  readonly isPrimaryGateEdge: boolean
  readonly flow: EdgeFlowState
}

export interface CollabSnapshot {
  readonly mission: MissionSpec
  readonly sprintNumber: number
  readonly sprintProgressPct: number
  readonly coherencePct: number
  readonly commitsLanded: number
  readonly testsPassed: number
  readonly totalAdded: number
  readonly totalRemoved: number
  readonly clockHms: string

  readonly activeCount: number
  readonly waitingCount: number
  readonly sprintingCount: number
  readonly doneCount: number

  readonly numDepths: number
  readonly directFrontierDependents: readonly number[]
  readonly convergingToMain: boolean

  readonly animPhase: number
  readonly pulseFlare: number
  readonly headline: string

  readonly nodes: readonly CollabNode[]
  readonly edges: readonly CausalEdge[]
  readonly gates: readonly [GateHudSummary, GateHudSummary, GateHudSummary, GateHudSummary, GateHudSummary]
  readonly inFlight: readonly InFlightPacket[]
  readonly triggers: readonly GateTriggerRecord[]
  readonly bundles: readonly ConvergenceBundle[]
}

export interface CollabViewMeta {
  readonly id: CollabViewId
  readonly aliases: readonly string[]
  readonly quickKey: string | null
  readonly perspective: CollabPerspective
  readonly shortLabel: string
  readonly topologyTag: string
  readonly titleEn: string
  readonly titleZh: string
  readonly descEn: string
  readonly descZh: string
}

export const BUILTIN_COLLAB_VIEWS: readonly CollabViewMeta[] = [
  {
    id: 'book',
    aliases: ['loom', 'spine', 'tva'],
    quickKey: null,
    perspective: 'story-tree',
    shortLabel: 'Temporal Loom',
    topologyTag: 'Dual-Page Spine',
    titleEn: 'TVA Temporal Loom Spine',
    titleZh: 'TVA 时间织机 · 双页神圣时间线',
    descEn: 'Dual-page variant terminals flanking a Retina TVA Chronomonitor / Plotter temporal filament loom',
    descZh: '左右双页探员终端环绕中央 Retina 级 TVA 时间织机与神圣时间线因果丝线中轴',
  },
  {
    id: 'observatory',
    aliases: ['dag', 'yggdrasil', 'obs', 'chronomonitor'],
    quickKey: 'g',
    perspective: 'story-tree',
    shortLabel: 'Chronomonitor',
    topologyTag: 'Top Panoramic Deck',
    titleEn: 'TVA Chronomonitor Panorama',
    titleZh: 'TVA 全景时间线监视器',
    descEn: 'Widescreen interactive Sacred Timeline branching DAG above the live multi-agent swarm',
    descZh: '宽银幕全景拓扑时间线分支星图（G1→G5→神圣时间线）+ 下方多探员实时流式终端阵列',
  },
  {
    id: 'kanban',
    aliases: ['board', 'sprint'],
    quickKey: 'w',
    perspective: 'task-centric',
    shortLabel: 'Kanban Flow',
    topologyTag: '4-Lane Agile Deck',
    titleEn: 'Agile Sprint Kanban Flow',
    titleZh: '四列敏捷研发看板流转',
    descEn: '4-lane agile sprint board with story-point burnup, P0 halos & clickable blocker pills',
    descZh: '四列敏捷冲刺泳道看板（待命阻塞 / 进行中 / 验证移交 / 已锁定）与故事点燃尽进度',
  },
  {
    id: 'jira',
    aliases: ['matrix', 'issues', 'linear'],
    quickKey: 'i',
    perspective: 'task-centric',
    shortLabel: 'Jira Matrix',
    topologyTag: 'Issue & Blocker Table',
    titleEn: 'Jira Sprint Issue & Blocker Matrix',
    titleZh: 'Jira 冲刺工单与阻塞矩阵',
    descEn: 'Filterable engineering issue table with ticket keys, P0..P2 priority & BLOCKED BY graph',
    descZh: '带实时筛选的研发工单矩阵（工单号、P0..P2 优先级、多模态交付指标与 BLOCKED BY 阻塞链）',
  },
  {
    id: 'workflow',
    aliases: ['flow', 'pipeline', 'comfy', 'n8n'],
    quickKey: 'f',
    perspective: 'workflow-centric',
    shortLabel: 'Workflow',
    topologyTag: 'Typed-Port Node Graph',
    titleEn: 'Multi-Modal Node & Port Pipeline',
    titleZh: '多模态节点数据流管线',
    descEn: 'ComfyUI / n8n topological processor columns with typed modality sockets & animated Bezier pipes',
    descZh: '参考 ComfyUI / n8n 的类型化输入输出端口节点图与跨阶段实时动态贝塞尔数据管道',
  },
  {
    id: 'dock',
    aliases: ['ledger', 'ops'],
    quickKey: null,
    perspective: 'story-tree',
    shortLabel: 'TVA Ledger',
    topologyTag: 'Right Command Rail',
    titleEn: 'TVA Nexus Ledger Dock',
    titleZh: 'TVA 分支收束台账与编年史',
    descEn: 'Expanded left terminal stage paired with a right-docked Temporal Loom, 5-Gate Matrix & Chronicle',
    descZh: '左侧大面积平铺终端舞台 + 右侧垂直时间织机、五门禁矩阵与 1→N 分支唤醒编年史',
  },
  {
    id: 'minimal',
    aliases: ['swarm', 'zen', 'wall'],
    quickKey: null,
    perspective: 'swarm',
    shortLabel: 'Pure Swarm',
    topologyTag: 'Full-Bleed Tiling',
    titleEn: 'Pure Wall-to-Wall Agent Swarm',
    titleZh: '满屏无边潜行终端集群',
    descEn: 'Edge-to-edge split workspace maximizing concurrent coding & multimodal agent viewports',
    descZh: '100% 满屏无缝切割的并发多 Agent 终端墙，配合潜行模式一秒化身重度研发工作站',
  },
]

export function findCollabView(query: string): CollabViewMeta | undefined {
  const q = query.trim().toLowerCase()
  if (!q) return undefined
  return BUILTIN_COLLAB_VIEWS.find(
    (v) =>
      v.id === q
      || v.shortLabel.toLowerCase() === q
      || v.aliases.some((a) => a.toLowerCase() === q),
  )
}

export function isKeyGateNode(node: CollabNode): boolean {
  return node.lifecycle.kind === 'working' && node.lifecycle.isKeyGate
}

export function captureCollabSnapshot(sim: Simulation, focusedIdx: number): CollabSnapshot {
  const n = sim.workers.length
  const waveDepth = new Array<number>(sim.dag.waves.length).fill(0)
  let curDepth = 0
  for (let wI = 0; wI < sim.dag.waves.length; wI += 1) {
    if (wI > 0 && !sim.dag.areParallelSiblingWaves(wI - 1, wI)) {
      curDepth += 1
    }
    waveDepth[wI] = curDepth
  }
  const numDepths = sim.dag.waves.length === 0 ? 1 : curDepth + 1

  const workerMeta: { gateShort: string; depth: number; isGk: boolean }[] = Array.from(
    { length: n },
    () => ({ gateShort: 'G1', depth: 0, isGk: false }),
  )
  sim.dag.waves.forEach((wave, wI) => {
    for (const mIdx of wave.memberIndices) {
      if (mIdx < n) {
        workerMeta[mIdx] = {
          gateShort: wave.gateShort,
          depth: waveDepth[wI]!,
          isGk: wave.gatekeeperIdx === mIdx,
        }
      }
    }
  })

  let activeCount = 0
  let waitingCount = 0
  let sprintingCount = 0
  let doneCount = 0
  const nodes: CollabNode[] = []

  sim.workers.forEach((w, idx) => {
    const p = w.persona()
    const model = p.models[w.modelIdx % p.models.length]!
    const spinner = p.spinnerFrames[w.spinnerTick % p.spinnerFrames.length]!
    const meta = workerMeta[idx]!

    let lifecycle: NodeLifecycle
    let lane: FlowLane

    if (w.dagState.kind === 'waiting') {
      waitingCount += 1
      const upstreamReach = sim.workers[w.dagState.blockerIdx]?.progressValue() ?? 0
      lifecycle = {
        kind: 'blocked',
        onGate: w.dagState.onGateLabel,
        blockerIdx: w.dagState.blockerIdx,
        blockerSlot: w.dagState.blockerSlot,
        blockerHandle: w.dagState.blockerHandle,
        expectedArtifact: w.dagState.expectedArtifact,
        upstreamReach,
      }
      lane = 'blocked'
    } else if (w.dagState.kind === 'unlocking') {
      sprintingCount += 1
      const packetSeq = w.dagState.packetSeq
      const pkt = sim.bus.inFlight.find((x) => x.seq === packetSeq)
      const transferReach = pkt ? Math.max(0, Math.min(1, pkt.progress)) : 0.88
      lifecycle = {
        kind: 'receiving',
        fromGate: w.dagState.gateLabel,
        fromIdx: w.dagState.fromIdx,
        fromSlot: w.dagState.fromSlot,
        fromHandle: w.dagState.fromHandle,
        artifact: w.dagState.artifact,
        transferReach,
      }
      lane = 'verifying-handoff'
    } else if (w.dagState.kind === 'active') {
      activeCount += 1
      const isFinishingSprint = w.progress.isFinishing()
      lane =
        isFinishingSprint || w.phase === 'verifying' || w.phase === 'syncing'
          ? 'verifying-handoff'
          : 'in-progress'
      lifecycle = {
        kind: 'working',
        isKeyGate: w.dagState.isKeyGate,
        downstreamBlocked: w.dagState.dependentsWaiting,
        reach: w.progressValue(),
        isFinishingSprint,
      }
    } else {
      doneCount += 1
      const art = w.dagState.artifact || shortFilename(w.activeFile)
      lifecycle = {
        kind: 'completed',
        artifact: art,
        unlockedCount: w.dagState.unlockedCount,
      }
      lane = 'merged-done'
    }

    const ticketNum = ((sim.bus.sprintNumber % 90) + 10) * 10 + w.slotId
    const ticketKey = `${sim.currentMission().ticketPrefix}-${ticketNum}`
    const logicalDistanceToMain = Math.max(1, numDepths - meta.depth)

    nodes.push({
      index: idx,
      slotId: w.slotId,
      ticketKey,
      handle: w.role.handle,
      roleTitle: w.role.title,
      stage: w.role.stage,
      gateLabel: meta.gateShort,
      topologicalDepth: meta.depth,
      logicalDistanceToMain,
      isWaveGatekeeper: meta.isGk,
      modality: w.effectiveModality(),
      telemetry: w.modalityTelemetry,
      personaIdx: w.personaIdx,
      personaId: p.id,
      personaName: p.displayName,
      cliCmd: p.cliCmd,
      glyph: p.glyph,
      model,
      accent: p.accent,
      secondary: p.secondary,
      activeFile: w.activeFile,
      shortFile: shortFilename(w.activeFile),
      phase: w.phase,
      spinner,
      diffAdded: w.diffAdded,
      diffRemoved: w.diffRemoved,
      contextPct: w.contextPct,
      tokensK: w.tokensK,
      sessionCode: w.sessionCode,
      pulseMs: w.pulseMs,
      isFocused: idx === focusedIdx,
      lifecycle,
      lane,
      rows: [...w.rows],
      activeStreaming: w.activeStep
        ? { row: w.activeStep.step.row, revealedChars: w.activeStep.revealedChars }
        : null,
    })
  })

  // Build normalized CausalEdges across the entire DAG
  const edges: CausalEdge[] = []
  for (let wI = 0; wI < sim.dag.waves.length; wI += 1) {
    const wave = sim.dag.waves[wI]!
    const gkIdx = wave.gatekeeperIdx

    const childWaves: number[] = []
    for (let candW = wI + 1; candW < sim.dag.waves.length; candW += 1) {
      const parent =
        sim.dag.areParallelSiblingWaves(candW - 1, candW) && candW >= 2 ? candW - 2 : candW - 1
      if (parent === wI) {
        childWaves.push(candW)
      }
    }

    if (childWaves.length === 0) {
      for (const mIdx of wave.memberIndices) {
        const mw = sim.workers[mIdx]!
        let flow: EdgeFlowState
        if (mw.dagState.kind === 'gate-done') {
          flow = { kind: 'locked' }
        } else if (mw.dagState.kind === 'active') {
          flow = {
            kind: 'growing',
            reach: mw.progressValue(),
            isKeyGate: mw.dagState.isKeyGate,
            isFinishing: mw.progress.isFinishing(),
          }
        } else {
          flow = { kind: 'dormant' }
        }
        edges.push({
          fromIdx: mIdx,
          toIdx: null,
          stage: mw.role.stage,
          payloadModality: mw.effectiveModality(),
          isPrimaryGateEdge: mIdx === gkIdx,
          flow,
        })
      }
    } else {
      for (const mIdx of wave.memberIndices) {
        if (mIdx === gkIdx) continue
        const mw = sim.workers[mIdx]!
        let flow: EdgeFlowState
        if (mw.dagState.kind === 'gate-done') {
          flow = { kind: 'locked' }
        } else if (mw.dagState.kind === 'active') {
          flow = {
            kind: 'growing',
            reach: mw.progressValue(),
            isKeyGate: false,
            isFinishing: mw.progress.isFinishing(),
          }
        } else {
          flow = { kind: 'dormant' }
        }
        edges.push({
          fromIdx: mIdx,
          toIdx: gkIdx,
          stage: mw.role.stage,
          payloadModality: mw.effectiveModality(),
          isPrimaryGateEdge: false,
          flow,
        })
      }

      const gkW = sim.workers[gkIdx]!
      for (const cw of childWaves) {
        for (const targetIdx of sim.dag.waves[cw]!.memberIndices) {
          const targetState = sim.workers[targetIdx]!.dagState
          let flow: EdgeFlowState
          if (targetState.kind === 'active' || targetState.kind === 'gate-done') {
            flow = { kind: 'locked' }
          } else if (targetState.kind === 'unlocking') {
            const pkt =
              sim.bus.inFlight.find((p) => p.seq === targetState.packetSeq)
              ?? sim.bus.inFlight.find((p) => p.fromIdx === gkIdx && p.toIdx === targetIdx)
            const reach = pkt ? Math.max(0, Math.min(1, pkt.progress)) : 0.88
            flow = { kind: 'sprinting', reach, artifact: targetState.artifact }
          } else if (gkW.dagState.kind === 'active') {
            flow = {
              kind: 'growing',
              reach: gkW.progressValue(),
              isKeyGate: true,
              isFinishing: gkW.progress.isFinishing(),
            }
          } else {
            flow = { kind: 'dormant' }
          }
          edges.push({
            fromIdx: gkIdx,
            toIdx: targetIdx,
            stage: wave.stage,
            payloadModality: gkW.effectiveModality(),
            isPrimaryGateEdge: true,
            flow,
          })
        }
      }
    }
  }

  const directFrontierDependents = sim.dag
    .nextDownstreamWaves()
    .flatMap((nw) => [...sim.dag.waves[nw]!.memberIndices])
    .filter((ti) => sim.workers[ti]!.dagState.kind === 'waiting')

  return {
    mission: sim.currentMission(),
    sprintNumber: sim.bus.sprintNumber,
    sprintProgressPct: sim.bus.sprintProgressPct,
    coherencePct: sim.bus.coherenceScore(),
    commitsLanded: sim.bus.commitsLanded,
    testsPassed: sim.bus.testsPassed,
    totalAdded: sim.bus.totalAdded,
    totalRemoved: sim.bus.totalRemoved,
    clockHms: sim.bus.formattedClock(),
    activeCount,
    waitingCount,
    sprintingCount,
    doneCount,
    numDepths,
    directFrontierDependents,
    convergingToMain: sim.dag.convergenceHoldMs > 0,
    animPhase: sim.bus.loomPhase,
    pulseFlare: sim.bus.coreFlare,
    headline: buildCausalHeadline(sim),
    nodes,
    edges,
    gates: sim.gateHudSummaries(),
    inFlight: [...sim.bus.inFlight],
    triggers: [...sim.bus.triggers],
    bundles: [...sim.bus.bundles],
  }
}

function buildCausalHeadline(sim: Simulation): string {
  for (const w of sim.workers) {
    if (w.dagState.kind === 'active' && w.dagState.isKeyGate) {
      const slot = String(w.slotId).padStart(2, '0')
      if (w.dagState.dependentsWaiting > 0) {
        return `★ KEY ${w.dagState.gateLabel}: #${slot} ${w.role.handle} → blocks ${w.dagState.dependentsWaiting} downstream`
      }
      return `★ FINAL ${w.dagState.gateLabel}: #${slot} ${w.role.handle} → weaving main`
    }
  }
  if (sim.bus.inFlight.length > 0) {
    return `↯ SPRINTING: ${sim.bus.inFlight.length} filaments waking downstream agents`
  }
  return '◈ ALL BRANCHES PRUNED & WOVEN → SACRED TIMELINE'
}

// ─── Lens 2: Task / Jira Issue Projection ───

export type TaskPriority = 'P0' | 'P1' | 'P2'

export interface TaskTicket {
  readonly nodeIdx: number
  readonly slotId: number
  readonly ticketKey: string
  readonly priority: TaskPriority
  readonly priorityBadge: string
  readonly stage: PipelineStage
  readonly gateLabel: string
  readonly modality: AgentModality
  readonly telemetry: ModalityTelemetry
  readonly lane: FlowLane
  readonly assigneeHandle: string
  readonly assigneeRole: string
  readonly agentGlyph: string
  readonly agentCli: string
  readonly agentAccent: RgbColor
  readonly shortArtifact: string
  readonly blockerTicketKey: string | null
  readonly blockerNodeIdx: number | null
  readonly downstreamDependents: number
  readonly flowReach: number
  readonly isSprinting: boolean
  readonly isFocused: boolean
  readonly storyPoints: number
}

export function projectTaskTickets(snap: CollabSnapshot): TaskTicket[] {
  const tickets: TaskTicket[] = snap.nodes.map((node) => {
    let priority: TaskPriority
    let blockerTicketKey: string | null = null
    let blockerNodeIdx: number | null = null
    let downstreamDependents = 0
    let flowReach = 0
    let isSprinting = false

    if (node.lifecycle.kind === 'working') {
      priority = node.lifecycle.isKeyGate ? 'P0' : 'P1'
      downstreamDependents = node.lifecycle.downstreamBlocked
      flowReach = node.lifecycle.reach
      isSprinting = node.lifecycle.isFinishingSprint
    } else if (node.lifecycle.kind === 'receiving') {
      priority = 'P1'
      blockerNodeIdx = node.lifecycle.fromIdx
      blockerTicketKey = snap.nodes[node.lifecycle.fromIdx]?.ticketKey ?? null
      flowReach = node.lifecycle.transferReach
      isSprinting = true
    } else if (node.lifecycle.kind === 'blocked') {
      priority = node.isWaveGatekeeper ? 'P1' : 'P2'
      blockerNodeIdx = node.lifecycle.blockerIdx
      blockerTicketKey = snap.nodes[node.lifecycle.blockerIdx]?.ticketKey ?? null
      flowReach = node.lifecycle.upstreamReach
    } else {
      priority = node.isWaveGatekeeper ? 'P0' : 'P2'
      downstreamDependents = node.lifecycle.unlockedCount
      flowReach = 1
    }

    const storyPoints =
      node.isWaveGatekeeper
        ? 8
        : node.modality === 'video' || node.modality === 'image' || node.modality === 'code'
          ? 5
          : 3

    const priorityBadge = priority === 'P0' ? 'P0 ★' : priority === 'P1' ? 'P1 ▲' : 'P2 ·'

    return {
      nodeIdx: node.index,
      slotId: node.slotId,
      ticketKey: node.ticketKey,
      priority,
      priorityBadge,
      stage: node.stage,
      gateLabel: node.gateLabel,
      modality: node.modality,
      telemetry: node.telemetry,
      lane: node.lane,
      assigneeHandle: node.handle,
      assigneeRole: node.roleTitle,
      agentGlyph: node.glyph,
      agentCli: node.cliCmd,
      agentAccent: node.accent,
      shortArtifact: node.shortFile,
      blockerTicketKey,
      blockerNodeIdx,
      downstreamDependents,
      flowReach,
      isSprinting,
      isFocused: node.isFocused,
      storyPoints,
    }
  })

  const laneRank: Record<FlowLane, number> = {
    'verifying-handoff': 0,
    'in-progress': 1,
    'blocked': 2,
    'merged-done': 3,
  }
  const priRank: Record<TaskPriority, number> = { P0: 0, P1: 1, P2: 2 }

  tickets.sort((a, b) => {
    const lr = laneRank[a.lane] - laneRank[b.lane]
    if (lr !== 0) return lr
    const pr = priRank[a.priority] - priRank[b.priority]
    if (pr !== 0) return pr
    return a.slotId - b.slotId
  })

  return tickets
}

// ─── Lens 3: Workflow / Typed-Port Dataflow Pipeline Projection ───

export interface WorkflowPortNode {
  readonly nodeIdx: number
  readonly slotId: number
  readonly ticketKey: string
  readonly handle: string
  readonly roleTitle: string
  readonly glyph: string
  readonly cliCmd: string
  readonly model: string
  readonly accent: RgbColor
  readonly stage: PipelineStage
  readonly gateLabel: string
  readonly isKeyGate: boolean
  readonly isFocused: boolean
  readonly lane: FlowLane
  readonly inputPort: {
    readonly modality: AgentModality
    readonly upstreamHandle: string
    readonly artifact: string
  } | null
  readonly outputModality: AgentModality
  readonly outputArtifact: string
  readonly telemetry: ModalityTelemetry
  readonly pipeState: EdgeFlowState
}

export interface WorkflowStageColumn {
  readonly depthIdx: number
  readonly gateHeader: string
  readonly stage: PipelineStage
  readonly nodes: readonly WorkflowPortNode[]
  readonly columnPipe: EdgeFlowState
}

function pipeRank(s: EdgeFlowState): number {
  if (s.kind === 'sprinting') return 4
  if (s.kind === 'growing' && s.isKeyGate) return 3
  if (s.kind === 'growing') return 2
  if (s.kind === 'locked') return 1
  return 0
}

export function projectWorkflowColumns(snap: CollabSnapshot): WorkflowStageColumn[] {
  const nDepths = Math.max(1, snap.numDepths)
  const buckets: number[][] = Array.from({ length: nDepths }, () => [])
  for (const node of snap.nodes) {
    buckets[Math.min(nDepths - 1, node.topologicalDepth)]!.push(node.index)
  }

  const columns: WorkflowStageColumn[] = []
  buckets.forEach((memberIndices, dIdx) => {
    if (memberIndices.length === 0) return
    const first = snap.nodes[memberIndices[0]!]!
    const gateLabels: string[] = []
    for (const mI of memberIndices) {
      const g = snap.nodes[mI]!.gateLabel
      if (!gateLabels.includes(g)) gateLabels.push(g)
    }
    const stageName = stageStudioShortName(first.stage, snap.mission.kind)
    const gateHeader = `${gateLabels.join('+')} · ${stageName}`

    let bestColPipe: EdgeFlowState = { kind: 'dormant' }
    const wfNodes: WorkflowPortNode[] = memberIndices.map((mI) => {
      const node = snap.nodes[mI]!
      let inputPort: WorkflowPortNode['inputPort'] = null
      if (node.lifecycle.kind === 'blocked') {
        const inMod = snap.nodes[node.lifecycle.blockerIdx]?.modality ?? 'code'
        inputPort = {
          modality: inMod,
          upstreamHandle: node.lifecycle.blockerHandle,
          artifact: node.lifecycle.expectedArtifact,
        }
      } else if (node.lifecycle.kind === 'receiving') {
        const inMod = snap.nodes[node.lifecycle.fromIdx]?.modality ?? 'code'
        inputPort = {
          modality: inMod,
          upstreamHandle: node.lifecycle.fromHandle,
          artifact: node.lifecycle.artifact,
        }
      } else if (dIdx > 0) {
        const inEdge = snap.edges.find((e) => e.toIdx === node.index)
        const up = inEdge ? snap.nodes[inEdge.fromIdx] : undefined
        if (up) {
          inputPort = {
            modality: up.modality,
            upstreamHandle: up.handle,
            artifact: up.shortFile,
          }
        }
      }

      let pipeState: EdgeFlowState
      if (node.lifecycle.kind === 'completed') {
        pipeState = { kind: 'locked' }
      } else if (node.lifecycle.kind === 'working') {
        pipeState = node.lifecycle.isFinishingSprint
          ? { kind: 'sprinting', reach: node.lifecycle.reach, artifact: node.shortFile }
          : {
              kind: 'growing',
              reach: node.lifecycle.reach,
              isKeyGate: node.lifecycle.isKeyGate,
              isFinishing: false,
            }
      } else {
        pipeState = { kind: 'dormant' }
      }

      if (pipeRank(pipeState) > pipeRank(bestColPipe)) {
        bestColPipe = pipeState
      }

      return {
        nodeIdx: node.index,
        slotId: node.slotId,
        ticketKey: node.ticketKey,
        handle: node.handle,
        roleTitle: node.roleTitle,
        glyph: node.glyph,
        cliCmd: node.cliCmd,
        model: node.model,
        accent: node.accent,
        stage: node.stage,
        gateLabel: node.gateLabel,
        isKeyGate: isKeyGateNode(node),
        isFocused: node.isFocused,
        lane: node.lane,
        inputPort,
        outputModality: node.modality,
        outputArtifact: node.shortFile,
        telemetry: node.telemetry,
        pipeState,
      }
    })

    for (const edge of snap.edges) {
      const fromNode = snap.nodes[edge.fromIdx]
      if (fromNode && fromNode.topologicalDepth === dIdx && edge.flow.kind === 'sprinting') {
        bestColPipe = edge.flow
        break
      }
    }

    wfNodes.sort((a, b) => {
      if (a.isKeyGate !== b.isKeyGate) return a.isKeyGate ? -1 : 1
      if (a.isFocused !== b.isFocused) return a.isFocused ? -1 : 1
      return a.slotId - b.slotId
    })

    columns.push({
      depthIdx: dIdx,
      gateHeader,
      stage: first.stage,
      nodes: wfNodes,
      columnPipe: bestColPipe,
    })
  })

  return columns
}
