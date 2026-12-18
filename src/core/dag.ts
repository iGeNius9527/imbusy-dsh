/**
 * 5-Wave Causal Dependency Graph (`SprintDag`):
 * Coordinates real causal engineering & studio dependencies:
 * `G1:SPEC -> G2:CORE -> G3:API -> G4:UI + G5:QA -> Sacred Mainline`.
 */
import type { PipelineStage } from '../types.ts'
import { ALL_STAGES, GATE_SHORT, nextDownstreamStage } from './modality.ts'

export type DagNodeState =
  | {
      readonly kind: 'gate-done'
      readonly gateLabel: string
      readonly artifact: string
      readonly unlockedCount: number
    }
  | {
      readonly kind: 'active'
      readonly gateLabel: string
      readonly isKeyGate: boolean
      readonly dependentsWaiting: number
    }
  | {
      readonly kind: 'unlocking'
      readonly gateLabel: string
      readonly fromIdx: number
      readonly fromSlot: number
      readonly fromHandle: string
      readonly fromPersona: string
      readonly artifact: string
      readonly packetSeq: number
    }
  | {
      readonly kind: 'waiting'
      readonly gateLabel: string
      readonly onGateLabel: string
      readonly blockerIdx: number
      readonly blockerSlot: number
      readonly blockerHandle: string
      readonly expectedArtifact: string
      readonly blockerPct: number
    }

export type GateStatus =
  | { readonly kind: 'absent' }
  | { readonly kind: 'locked-done' }
  | { readonly kind: 'tail-finishing' }
  | { readonly kind: 'active-gate' }
  | { readonly kind: 'unlocking-in-flight' }
  | { readonly kind: 'blocked-on'; readonly parentGate: string }

export interface GateHudSummary {
  readonly gateLabel: string
  readonly stage: PipelineStage
  readonly status: GateStatus
  readonly leadSlot: number | null
  readonly leadHandle: string
  readonly progressPct: number
  readonly progressFloat: number
  readonly workerCount: number
  readonly waitingDownstream: number
}

export interface DagWave {
  readonly gateShort: string
  readonly stage: PipelineStage
  readonly gatekeeperIdx: number
  readonly memberIndices: readonly number[]
}

export class SprintDag {
  waves: DagWave[]
  activeWaveIdx: number
  convergenceHoldMs: number

  private constructor(waves: DagWave[], activeWaveIdx: number) {
    this.waves = waves
    this.activeWaveIdx = activeWaveIdx
    this.convergenceHoldMs = 0
  }

  static build(workerStages: readonly PipelineStage[]): SprintDag {
    const byStage: number[][] = [[], [], [], [], []]
    workerStages.forEach((st, idx) => {
      byStage[st]!.push(idx)
    })

    const waves: DagWave[] = []
    for (const stage of ALL_STAGES) {
      const members = byStage[stage]!
      if (members.length > 0) {
        waves.push({
          gateShort: GATE_SHORT[stage]!,
          stage,
          gatekeeperIdx: members[0]!,
          memberIndices: [...members],
        })
      }
    }

    // If all agents share 1 stage (e.g. N=2 custom), split into 2 causal waves
    // so there is always an upstream key-node unlocking a downstream teammate.
    if (waves.length === 1 && waves[0]!.memberIndices.length >= 2) {
      const all = [...waves[0]!.memberIndices]
      const st = waves[0]!.stage
      const mid = Math.max(1, Math.floor(all.length / 2))
      const left = all.slice(0, mid)
      const right = all.slice(mid)
      waves.length = 0
      waves.push({
        gateShort: 'G1',
        stage: st,
        gatekeeperIdx: left[0]!,
        memberIndices: left,
      })
      waves.push({
        gateShort: 'G2',
        stage: nextDownstreamStage(st),
        gatekeeperIdx: right[0]!,
        memberIndices: right,
      })
    }

    const initialActive = waves.length >= 3 ? 1 : 0
    return new SprintDag(waves, initialActive)
  }

  /**
   * `G4:UI (3)` and `G5:QA (4)` fan out in parallel once `G3:API (2)` completes when >= 4 waves exist.
   */
  areParallelSiblingWaves(waveA: number, waveB: number): boolean {
    if (waveA === waveB) return true
    const wa = this.waves[waveA]
    const wb = this.waves[waveB]
    if (!wa || !wb || this.waves.length < 4) return false
    return (wa.stage === 3 && wb.stage === 4) || (wa.stage === 4 && wb.stage === 3)
  }

  frontierWaveIndices(): number[] {
    if (this.waves.length === 0) return []
    const primary = Math.min(this.activeWaveIdx, this.waves.length - 1)
    const out = [primary]
    for (let idx = primary + 1; idx < this.waves.length; idx += 1) {
      if (this.areParallelSiblingWaves(primary, idx)) {
        out.push(idx)
      }
    }
    return out
  }

  nextDownstreamWaves(): number[] {
    const frontier = this.frontierWaveIndices()
    const lastF = frontier[frontier.length - 1]
    if (lastF === undefined) return []
    const nextPrimary = lastF + 1
    if (nextPrimary >= this.waves.length) return []
    const out = [nextPrimary]
    for (let idx = nextPrimary + 1; idx < this.waves.length; idx += 1) {
      if (this.areParallelSiblingWaves(nextPrimary, idx)) {
        out.push(idx)
      }
    }
    return out
  }

  countDownstreamDependents(): number {
    const frontier = this.frontierWaveIndices()
    const lastF = frontier[frontier.length - 1]
    if (lastF === undefined) return 0
    let total = 0
    for (let i = lastF + 1; i < this.waves.length; i += 1) {
      total += this.waves[i]!.memberIndices.length
    }
    return total
  }
}
