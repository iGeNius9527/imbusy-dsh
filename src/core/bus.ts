/**
 * Central coordination bus & Chrono-Loom physics state (`SynergyBus`):
 * Manages flying artifact handoff comets, `1 -> Many` key-gate fan-out chronicles,
 * and Sacred Mainline convergence bundles with bounded O(1) ring capacities.
 */
import type { PipelineStage } from '../types.ts'
import type { MissionSpec } from './missions.ts'

export const MAX_HANDOFF_HISTORY = 28
export const MAX_IN_FLIGHT_PACKETS = 16
export const MAX_CONVERGENCE_BUNDLES = 6
export const MAX_TRIGGER_LOGS = 6

export interface HandoffEvent {
  readonly seq: number
  readonly clockHms: string
  readonly fromIdx: number
  readonly fromHandle: string
  readonly fromPersona: string
  readonly toIdx: number
  readonly toHandle: string
  readonly toPersona: string
  readonly stage: PipelineStage
  readonly gateLabel: string
  readonly artifact: string
  readonly summary: string
}

export interface InFlightPacket {
  readonly seq: number
  readonly gateLabel: string
  readonly fromIdx: number
  readonly fromSlot: number
  readonly fromHandle: string
  readonly fromPersona: string
  readonly toIdx: number
  readonly toSlot: number
  readonly toHandle: string
  readonly toPersona: string
  readonly stage: PipelineStage
  readonly artifact: string
  progress: number
  crossedCore: boolean
}

export interface GateTriggerTarget {
  readonly slotId: number
  readonly glyph: string
  readonly handle: string
}

export interface GateTriggerRecord {
  readonly gateLabel: string
  readonly stage: PipelineStage
  readonly fromSlot: number
  readonly fromGlyph: string
  readonly fromHandle: string
  readonly artifact: string
  readonly targets: readonly GateTriggerTarget[]
}

export interface BundleNode {
  readonly gateLabel: string
  readonly glyph: string
  readonly handle: string
  readonly persona: string
  readonly stage: PipelineStage
  readonly action: string
}

export interface ConvergenceBundle {
  readonly weaveId: number
  readonly commitHash: string
  readonly title: string
  readonly nodes: readonly BundleNode[]
  readonly testsDelta: number
}

const TAU = Math.PI * 2

export class SynergyBus {
  mission: MissionSpec
  sprintNumber = 24
  sprintProgressPct = 42
  stageProgress: [number, number, number, number, number] = [100, 76, 0, 0, 0]
  completedTasks = 14
  testsPassed = 184
  totalAdded = 1420
  totalRemoved = 318
  commitsLanded = 19

  handoffs: HandoffEvent[] = []
  inFlight: InFlightPacket[] = []
  triggers: GateTriggerRecord[] = []
  bundles: ConvergenceBundle[] = []
  waveChain: BundleNode[] = []

  loomPhase = 0.85
  coreFlare = 0.75

  private nextSeq = 1
  private nextWeaveId = 19
  private simSeconds: number
  private clockAccumMs = 0

  constructor(mission: MissionSpec, baseSeconds = Math.floor(Date.now() / 1000)) {
    this.mission = mission
    this.simSeconds = baseSeconds
  }

  switchMission(mission: MissionSpec): void {
    this.mission = mission
    this.sprintNumber = Math.max(1, (this.sprintNumber + 1) % 10000)
    this.sprintProgressPct = 28
    this.stageProgress = [100, 68, 0, 0, 0]
    this.handoffs = []
    this.inFlight = []
    this.triggers = []
    this.bundles = []
    this.waveChain = []
    this.coreFlare = 1.0
  }

  pruneForTeamSize(teamLen: number): void {
    if (teamLen === 0) {
      this.inFlight = []
      return
    }
    this.inFlight = this.inFlight.filter((p) => p.fromIdx < teamLen && p.toIdx < teamLen)
  }

  tickLoom(dtMs: number): { readonly visualChanged: boolean; readonly arrived: InFlightPacket[] } {
    if (dtMs <= 0) return { visualChanged: false, arrived: [] }

    this.clockAccumMs += dtMs
    if (this.clockAccumMs >= 1000) {
      this.simSeconds += Math.floor(this.clockAccumMs / 1000)
      this.clockAccumMs %= 1000
    }

    const dtSec = dtMs / 1000
    this.loomPhase = (this.loomPhase + dtSec * 2.1) % TAU
    if (this.coreFlare > 0) {
      this.coreFlare = Math.max(0, this.coreFlare - dtSec * 0.9)
    }

    const decay = Math.exp(-3.4 * dtSec)
    let crossedAny = false
    for (const pkt of this.inFlight) {
      pkt.progress = 1 - (1 - pkt.progress) * decay + 0.38 * dtSec
      if (!pkt.crossedCore && pkt.progress >= 0.48) {
        pkt.crossedCore = true
        crossedAny = true
      }
    }
    if (crossedAny) {
      this.coreFlare = Math.max(this.coreFlare, 0.92)
    }

    const arrived: InFlightPacket[] = []
    const remaining: InFlightPacket[] = []
    for (const pkt of this.inFlight) {
      if (pkt.progress >= 1.0) {
        arrived.push(pkt)
      } else {
        remaining.push(pkt)
      }
    }
    this.inFlight = remaining
    return { visualChanged: true, arrived }
  }

  formattedClock(): string {
    const daySecs = ((this.simSeconds % 86400) + 86400) % 86400
    const h = Math.floor(daySecs / 3600)
    const m = Math.floor((daySecs % 3600) / 60)
    const s = daySecs % 60
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  recordDiff(added: number, removed: number): void {
    this.totalAdded += added
    this.totalRemoved += removed
  }

  recordTaskVerified(newTests: number): void {
    this.testsPassed = Math.min(99999, this.testsPassed + newTests)
    this.commitsLanded += 1
    this.completedTasks += 1
  }

  spawnUnlockPacket(params: {
    readonly gateLabel: string
    readonly fromIdx: number
    readonly fromSlot: number
    readonly fromHandle: string
    readonly fromPersona: string
    readonly toIdx: number
    readonly toSlot: number
    readonly toHandle: string
    readonly toPersona: string
    readonly stage: PipelineStage
    readonly artifact: string
    readonly summary: string
    readonly initialProgress: number
  }): number {
    const seq = this.nextSeq
    this.nextSeq += 1

    if (this.inFlight.length >= MAX_IN_FLIGHT_PACKETS) {
      this.inFlight.shift()
    }
    this.inFlight.push({
      seq,
      gateLabel: params.gateLabel,
      fromIdx: params.fromIdx,
      fromSlot: params.fromSlot,
      fromHandle: params.fromHandle,
      fromPersona: params.fromPersona,
      toIdx: params.toIdx,
      toSlot: params.toSlot,
      toHandle: params.toHandle,
      toPersona: params.toPersona,
      stage: params.stage,
      artifact: params.artifact,
      progress: params.initialProgress,
      crossedCore: params.initialProgress >= 0.5,
    })

    if (this.handoffs.length >= MAX_HANDOFF_HISTORY) {
      this.handoffs.shift()
    }
    this.handoffs.push({
      seq,
      clockHms: this.formattedClock(),
      fromIdx: params.fromIdx,
      fromHandle: params.fromHandle,
      fromPersona: params.fromPersona,
      toIdx: params.toIdx,
      toHandle: params.toHandle,
      toPersona: params.toPersona,
      stage: params.stage,
      gateLabel: params.gateLabel,
      artifact: params.artifact,
      summary: params.summary,
    })

    return seq
  }

  recordGateFanout(params: {
    readonly gateLabel: string
    readonly stage: PipelineStage
    readonly fromSlot: number
    readonly fromGlyph: string
    readonly fromHandle: string
    readonly fromPersona: string
    readonly artifact: string
    readonly targets: readonly GateTriggerTarget[]
  }): void {
    const unlockedSummary =
      params.targets.length === 0
        ? `${params.artifact} → mainline`
        : `${params.artifact} → ${params.targets.slice(0, 3).map((t) => t.handle).join(', ')}`

    if (this.waveChain.length < 6) {
      this.waveChain.push({
        gateLabel: params.gateLabel,
        glyph: params.fromGlyph,
        handle: params.fromHandle,
        persona: params.fromPersona,
        stage: params.stage,
        action: unlockedSummary,
      })
    }

    if (params.targets.length > 0) {
      if (this.triggers.length >= MAX_TRIGGER_LOGS) {
        this.triggers.shift()
      }
      this.triggers.push({
        gateLabel: params.gateLabel,
        stage: params.stage,
        fromSlot: params.fromSlot,
        fromGlyph: params.fromGlyph,
        fromHandle: params.fromHandle,
        artifact: params.artifact,
        targets: params.targets,
      })
    }

    this.coreFlare = 1.0
  }

  finalizeWaveConvergence(testsDelta: number): void {
    const nodes = [...this.waveChain]
    this.waveChain = []
    if (nodes.length > 0) {
      const weaveId = this.nextWeaveId
      this.nextWeaveId += 1
      const hashVal = ((Math.imul(this.nextSeq, 0x9e3779b9) ^ Math.imul(weaveId, 0x517cc1b7)) >>> 0) & 0x0fffffff
      const msIdx = this.completedMilestones()
      const title = this.mission.milestones[msIdx] ?? 'Sacred mainline convergence'
      if (this.bundles.length >= MAX_CONVERGENCE_BUNDLES) {
        this.bundles.shift()
      }
      this.bundles.push({
        weaveId,
        commitHash: hashVal.toString(16).padStart(7, '0'),
        title,
        nodes,
        testsDelta,
      })
    }

    this.coreFlare = 1.0
    const nextPct = this.sprintProgressPct + 14
    if (nextPct >= 100) {
      this.sprintNumber += 1
      this.sprintProgressPct = 18
    } else {
      this.sprintProgressPct = nextPct
    }
  }

  completedMilestones(): number {
    const total = this.mission.milestones.length
    if (total === 0) return 0
    return Math.min(total - 1, Math.floor((this.sprintProgressPct * total) / 100))
  }

  coherenceScore(): number {
    return 98.5 + Math.abs(Math.sin(this.loomPhase)) * 1.3
  }
}
