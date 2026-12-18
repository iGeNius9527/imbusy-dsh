/**
 * Pure Headless Causal Multi-Agent Simulation Coordinator (`Simulation`).
 * Zero React, DOM, or Node dependencies.
 */
import type { PipelineStage } from '../types.ts'
import { SynergyBus, type GateTriggerTarget } from './bus.ts'
import { SprintDag, type GateHudSummary, type GateStatus } from './dag.ts'
import { ALL_STAGES, GATE_SHORT, shortFilename } from './modality.ts'
import { builtinMissions, rolePoolForMission, type MissionSpec } from './missions.ts'
import { ALL_PERSONAS, CODE_PERSONA_COUNT, defaultPersonaForModality } from './personas.ts'
import { WIRE_CEILING } from './progress.ts'
import { FastRng } from './rng.ts'
import { AgentWorker, type CompletedArtifact } from './worker.ts'

export const MIN_DEFAULT_AGENTS = 2
export const MAX_DEFAULT_AGENTS = 20
export const HARD_MAX_AGENTS = 24

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

export interface SimulationOptions {
  readonly seed?: number
  readonly initialCount?: number
  readonly missions?: readonly MissionSpec[]
  readonly missionIdx?: number
  readonly allowedPersonas?: readonly number[]
}

export class Simulation {
  readonly rng: FastRng
  readonly seed: number
  layoutSeed: number
  missions: MissionSpec[]
  missionIdx: number
  readonly bus: SynergyBus
  dag: SprintDag
  workers: AgentWorker[] = []
  allowedPersonas: number[]
  private nextPersonaCursor = 0

  constructor(options: SimulationOptions = {}) {
    const actualSeed = options.seed ?? (((Date.now() & 0xffffffff) ^ 0x517cc1b7) >>> 0)
    this.seed = actualSeed
    this.rng = FastRng.fromSeed(actualSeed)
    this.layoutSeed = this.rng.nextU32()
    this.missions = options.missions && options.missions.length > 0 ? [...options.missions] : builtinMissions()
    this.missionIdx = (options.missionIdx ?? 0) % Math.max(1, this.missions.length)
    this.allowedPersonas = options.allowedPersonas ? [...options.allowedPersonas] : []
    this.bus = new SynergyBus(this.missions[this.missionIdx]!)
    this.dag = SprintDag.build([])
    this.respawnTeam(clamp(options.initialCount ?? 10, 1, HARD_MAX_AGENTS))
  }

  currentMission(): MissionSpec {
    return this.missions[this.missionIdx]!
  }

  respawnTeam(count: number): void {
    const clamped = clamp(Math.round(count), 1, HARD_MAX_AGENTS)
    this.layoutSeed = this.rng.nextU32()
    this.workers = []

    const codePersonaBag =
      this.allowedPersonas.length > 0
        ? [...this.allowedPersonas]
        : Array.from({ length: CODE_PERSONA_COUNT }, (_, i) => i)
    this.rng.shuffle(codePersonaBag)
    this.nextPersonaCursor = 0

    const mission = this.currentMission()
    const roles = rolePoolForMission(mission)

    for (let idx = 0; idx < clamped; idx += 1) {
      const role = roles[idx % roles.length]!
      let pIdx: number
      if (this.allowedPersonas.length > 0 || role.modality === 'code') {
        pIdx = codePersonaBag[this.nextPersonaCursor % codePersonaBag.length]!
        this.nextPersonaCursor += 1
      } else {
        pIdx = defaultPersonaForModality(role.modality, idx)
      }
      const worker = new AgentWorker(idx + 1, role, pIdx, mission, this.rng.fork())
      this.workers.push(worker)
    }

    this.rebuildCausalDagAndSeedHistory()
  }

  private parentWaveOf(waveIdx: number): number {
    if (waveIdx === 0) return 0
    if (this.dag.areParallelSiblingWaves(waveIdx - 1, waveIdx) && waveIdx >= 2) {
      return waveIdx - 2
    }
    return waveIdx - 1
  }

  private rebuildCausalDagAndSeedHistory(): void {
    const stages = this.workers.map((w) => w.role.stage)
    this.dag = SprintDag.build(stages)
    const mission = this.currentMission()

    this.bus.handoffs = []
    this.bus.inFlight = []
    this.bus.triggers = []
    this.bus.waveChain = []

    if (this.dag.waves.length === 0) return

    const frontier = this.dag.frontierWaveIndices()
    const firstFrontier = frontier[0]!
    const downstreamWaiting = this.dag.countDownstreamDependents()

    let prevGateHandle = '@arch'
    let prevGateSlot = 1
    let prevGatePersona = 'dsh'
    let prevGateLabel = 'G1'
    let prevArtifact = 'rfc-042-zero-copy-wal.md'

    // 1. Pre-warm completed upstream waves (`wIdx < firstFrontier`) as `gate-done`
    for (let wIdx = 0; wIdx < firstFrontier; wIdx += 1) {
      const wave = this.dag.waves[wIdx]!
      const nextMembers: GateTriggerTarget[] = this.dag.waves[firstFrontier]!.memberIndices.map((ti) => ({
        slotId: this.workers[ti]!.slotId,
        glyph: this.workers[ti]!.persona().glyph,
        handle: this.workers[ti]!.role.handle,
      }))
      const unlockedNames = nextMembers
        .slice(0, 3)
        .map((t) => `#${String(t.slotId).padStart(2, '0')} ${t.handle}`)
      const unlockedDesc = `unblocked ${unlockedNames.join(', ')}`

      for (const mIdx of wave.memberIndices) {
        this.workers[mIdx]!.initForDagState({
          state: {
            kind: 'gate-done',
            gateLabel: wave.gateShort,
            artifact: '',
            unlockedCount: nextMembers.length,
          },
          mission,
          upstreamPeer: prevGateHandle,
          upstreamArtifact: prevArtifact,
          prewarmProgressPct: 100,
          unlockedDescIfDone: unlockedDesc,
        })
      }

      const gk = this.workers[wave.gatekeeperIdx]!
      prevGateHandle = gk.role.handle
      prevGateSlot = gk.slotId
      prevGatePersona = gk.persona().shortBadge
      prevGateLabel = wave.gateShort
      prevArtifact = shortFilename(gk.activeFile)

      this.bus.recordGateFanout({
        gateLabel: wave.gateShort,
        stage: wave.stage,
        fromSlot: prevGateSlot,
        fromGlyph: gk.persona().glyph,
        fromHandle: prevGateHandle,
        fromPersona: prevGatePersona,
        artifact: prevArtifact,
        targets: nextMembers,
      })
    }

    // 2. Initialize Active Frontier Wave(s) at ~58% so progressive wire growth & sprint happen quickly
    let activeGatekeeperIdx = this.dag.waves[firstFrontier]!.gatekeeperIdx
    for (const fW of frontier) {
      const wave = this.dag.waves[fW]!
      activeGatekeeperIdx = wave.gatekeeperIdx
      for (const mIdx of wave.memberIndices) {
        const isGk = mIdx === wave.gatekeeperIdx
        const pct = isGk ? 58 : 36
        const w = this.workers[mIdx]!
        w.initForDagState({
          state: {
            kind: 'active',
            gateLabel: wave.gateShort,
            isKeyGate: isGk,
            dependentsWaiting: isGk ? downstreamWaiting : 0,
          },
          mission,
          upstreamPeer: prevGateHandle,
          upstreamArtifact: prevArtifact,
          prewarmProgressPct: pct,
          unlockedDescIfDone: '',
        })
        if (firstFrontier > 0) {
          w.unshiftRow({
            kind: 'gate-unblocked',
            id: 900000 + mIdx,
            gateLabel: prevGateLabel,
            fromSlot: prevGateSlot,
            fromHandle: prevGateHandle,
            fromPersona: prevGatePersona,
            artifact: prevArtifact,
          })
        }
      }
    }

    // 3. Initialize all Downstream Waves as strictly `waiting` on their upstream Gatekeeper
    const gkPct = this.workers[activeGatekeeperIdx]!.taskProgressPct()
    const lastF = frontier[frontier.length - 1] ?? firstFrontier
    for (let wIdx = lastF + 1; wIdx < this.dag.waves.length; wIdx += 1) {
      const parentW = this.parentWaveOf(wIdx)
      const blockerIdx = this.dag.waves[parentW]!.gatekeeperIdx
      const blocker = this.workers[blockerIdx]!
      const onGate = this.dag.waves[parentW]!.gateShort
      const expectedArt = shortFilename(blocker.activeFile)
      const bPct = parentW <= lastF ? gkPct : 0
      const wave = this.dag.waves[wIdx]!

      for (const mIdx of wave.memberIndices) {
        this.workers[mIdx]!.initForDagState({
          state: {
            kind: 'waiting',
            gateLabel: wave.gateShort,
            onGateLabel: onGate,
            blockerIdx,
            blockerSlot: blocker.slotId,
            blockerHandle: blocker.role.handle,
            expectedArtifact: expectedArt,
            blockerPct: bPct,
          },
          mission,
          upstreamPeer: blocker.role.handle,
          upstreamArtifact: expectedArt,
          prewarmProgressPct: 0,
          unlockedDescIfDone: '',
        })
      }
    }

    // Seed 1 historical converged bundle in the Causal Chronicle
    if (this.bus.bundles.length === 0 && this.dag.waves.length >= 2) {
      const pastNodes = this.dag.waves.slice(0, 3).map((w) => {
        const gk = this.workers[w.gatekeeperIdx]!
        return {
          gateLabel: w.gateShort,
          glyph: gk.persona().glyph,
          handle: gk.role.handle,
          persona: gk.persona().shortBadge,
          stage: w.stage,
          action: `${shortFilename(gk.activeFile)} ✓`,
        }
      })
      this.bus.bundles.push({
        weaveId: 18,
        commitHash: '063f3f5',
        title: mission.milestones[0] ?? 'Initial wire contract',
        nodes: pastNodes,
        testsDelta: 28,
      })
    }

    this.syncStageProgressBars()
  }

  addAgent(): boolean {
    if (this.workers.length >= HARD_MAX_AGENTS) return false
    const idx = this.workers.length
    const mission = this.currentMission()
    const roles = rolePoolForMission(mission)
    const role = roles[idx % roles.length]!
    let pIdx: number
    if (this.allowedPersonas.length > 0) {
      pIdx = this.allowedPersonas[this.nextPersonaCursor % this.allowedPersonas.length]!
      this.nextPersonaCursor += 1
    } else if (role.modality === 'code') {
      pIdx = this.nextPersonaCursor % CODE_PERSONA_COUNT
      this.nextPersonaCursor += 1
    } else {
      pIdx = defaultPersonaForModality(role.modality, idx)
    }
    const worker = new AgentWorker(idx + 1, role, pIdx, mission, this.rng.fork())
    this.workers.push(worker)
    this.rebuildCausalDagAndSeedHistory()
    this.workers[idx]!.pulseMs = 1200
    return true
  }

  removeAgent(): boolean {
    if (this.workers.length <= MIN_DEFAULT_AGENTS) return false
    this.workers.pop()
    this.bus.pruneForTeamSize(this.workers.length)
    this.rebuildCausalDagAndSeedHistory()
    return true
  }

  setTeamSize(targetCount: number): boolean {
    const clamped = clamp(Math.round(targetCount), MIN_DEFAULT_AGENTS, HARD_MAX_AGENTS)
    if (clamped === this.workers.length) return false
    this.respawnTeam(clamped)
    return true
  }

  selectMission(idx: number): boolean {
    if (this.missions.length === 0) return false
    const nextIdx = ((idx % this.missions.length) + this.missions.length) % this.missions.length
    if (nextIdx === this.missionIdx) return false
    this.missionIdx = nextIdx
    this.bus.switchMission(this.missions[this.missionIdx]!)
    this.respawnTeam(this.workers.length)
    return true
  }

  selectMissionById(id: string): boolean {
    const q = id.trim().toLowerCase()
    const idx = this.missions.findIndex(
      (m) => m.id.toLowerCase() === q || m.repoName.toLowerCase() === q || m.ticketPrefix.toLowerCase() === q,
    )
    if (idx < 0) return false
    return this.selectMission(idx)
  }

  cycleMission(reverse = false): void {
    if (this.missions.length === 0) return
    const delta = reverse ? this.missions.length - 1 : 1
    this.selectMission(this.missionIdx + delta)
  }

  randomizeAllPersonas(): void {
    const bag =
      this.allowedPersonas.length > 0
        ? [...this.allowedPersonas]
        : Array.from({ length: ALL_PERSONAS.length }, (_, i) => i)
    this.rng.shuffle(bag)
    this.workers.forEach((w, i) => {
      w.setPersona(bag[i % bag.length]!)
      w.pulseMs = 900
    })
  }

  private workerGateRole(workerIdx: number): { readonly gateShort: string; readonly isGk: boolean } {
    for (const wave of this.dag.waves) {
      if (wave.memberIndices.includes(workerIdx)) {
        return { gateShort: wave.gateShort, isGk: wave.gatekeeperIdx === workerIdx }
      }
    }
    return { gateShort: 'G1', isGk: false }
  }

  private workerIsInFrontier(workerIdx: number): boolean {
    return this.dag.frontierWaveIndices().some((wi) => this.dag.waves[wi]!.memberIndices.includes(workerIdx))
  }

  tick(dtMs: number): boolean {
    const { visualChanged, arrived } = this.bus.tickLoom(dtMs)
    let anyDirty = visualChanged
    const mission = this.currentMission()

    // 1. Physical Comet Arrival -> Wake up `unlocking` agents on exact contact!
    const downstreamWaiting = this.dag.countDownstreamDependents()
    for (const pkt of arrived) {
      const target = this.workers[pkt.toIdx]
      if (!target) continue
      if (target.dagState.kind === 'unlocking' && target.dagState.packetSeq === pkt.seq) {
        const { gateShort, isGk } = this.workerGateRole(pkt.toIdx)
        target.activateFromGate({
          gateLabel: gateShort,
          isKeyGate: isGk,
          dependentsWaiting: isGk ? downstreamWaiting : 0,
          fromInfo: {
            gateLabel: pkt.gateLabel,
            fromSlot: pkt.fromSlot,
            fromHandle: pkt.fromHandle,
            fromPersona: pkt.fromPersona,
            artifact: pkt.artifact,
          },
          mission,
        })
        anyDirty = true
      }
    }

    // 2. Mainline Convergence hold before rolling into the next Sprint Wave (`G1`)
    if (this.dag.convergenceHoldMs > 0) {
      this.dag.convergenceHoldMs = Math.max(0, this.dag.convergenceHoldMs - dtMs)
      if (this.dag.convergenceHoldMs === 0) {
        this.startNextSprintWave()
        anyDirty = true
      }
      return anyDirty
    }

    // 3. Step all workers
    const finished: { readonly idx: number; readonly art: CompletedArtifact }[] = []
    this.workers.forEach((w, idx) => {
      const res = w.tick(dtMs)
      if (res.dirty) anyDirty = true
      if (res.completed) finished.push({ idx, art: res.completed })
    })

    // 4. Process task completions & Key-Gate Fan-Out Triggers!
    for (const { idx: doneIdx, art } of finished) {
      this.bus.recordDiff(art.added, art.removed)
      this.bus.recordTaskVerified(art.verifiedTests)
      const { gateShort, isGk } = this.workerGateRole(doneIdx)
      const nextWaves = this.dag.nextDownstreamWaves()

      if (isGk && nextWaves.length > 0 && this.workerIsInFrontier(doneIdx)) {
        this.triggerDownstreamWaves(doneIdx, gateShort, art.artifact, nextWaves)
      } else {
        this.workers[doneIdx]!.markGateDone(gateShort, 0, 'ready for mainline weave')
      }
      anyDirty = true
    }

    // 5. Fan-In Mainline Convergence Barrier
    if (
      this.dag.nextDownstreamWaves().length === 0
      && this.workers.length > 0
      && this.workers.every((w) => w.dagState.kind === 'gate-done')
    ) {
      for (const fw of this.dag.frontierWaveIndices()) {
        const wave = this.dag.waves[fw]!
        const gk = this.workers[wave.gatekeeperIdx]!
        this.bus.recordGateFanout({
          gateLabel: wave.gateShort,
          stage: wave.stage,
          fromSlot: gk.slotId,
          fromGlyph: gk.persona().glyph,
          fromHandle: gk.role.handle,
          fromPersona: gk.persona().shortBadge,
          artifact: shortFilename(gk.activeFile),
          targets: [],
        })
      }
      const testsDelta = this.rng.rangeInclusive(18, 46)
      this.bus.finalizeWaveConvergence(testsDelta)
      this.dag.convergenceHoldMs = 1100
      anyDirty = true
    }

    // 6. Keep waiting blocker percentages synced 1:1
    this.syncWaitingPercentagesAndBars()
    return anyDirty
  }

  private triggerDownstreamWaves(
    fromIdx: number,
    gateLabel: string,
    rawArtifact: string,
    nextWaves: readonly number[],
  ): void {
    const fromW = this.workers[fromIdx]!
    const shortArt = shortFilename(rawArtifact)
    const targetIndices: number[] = []
    for (const nw of nextWaves) {
      for (const mIdx of this.dag.waves[nw]!.memberIndices) {
        targetIndices.push(mIdx)
      }
    }

    const targetMeta: GateTriggerTarget[] = targetIndices.map((ti) => ({
      slotId: this.workers[ti]!.slotId,
      glyph: this.workers[ti]!.persona().glyph,
      handle: this.workers[ti]!.role.handle,
    }))

    const unlockedNames = targetMeta.slice(0, 4).map((t) => `#${String(t.slotId).padStart(2, '0')} ${t.handle}`)
    const suffix = targetMeta.length > 4 ? ` +${targetMeta.length - 4}` : ''
    const unlockedDesc = `triggered ${unlockedNames.join(', ')}${suffix}`

    const reachAtFinish = clamp(fromW.progressValue(), 0.18, WIRE_CEILING)
    fromW.markGateDone(gateLabel, targetIndices.length, unlockedDesc)
    this.dag.activeWaveIdx = nextWaves[0]!

    targetIndices.forEach((toIdx, volleyI) => {
      const toW = this.workers[toIdx]!
      const startPos = Math.max(0.12, reachAtFinish - Math.min(4, volleyI) * 0.024)
      const seq = this.bus.spawnUnlockPacket({
        gateLabel,
        fromIdx,
        fromSlot: fromW.slotId,
        fromHandle: fromW.role.handle,
        fromPersona: fromW.persona().shortBadge,
        toIdx,
        toSlot: toW.slotId,
        toHandle: toW.role.handle,
        toPersona: toW.persona().shortBadge,
        stage: fromW.role.stage,
        artifact: shortArt,
        summary: `${gateLabel} unlocked ${toW.role.handle}`,
        initialProgress: startPos,
      })

      toW.beginUnlocking({
        gateLabel,
        fromIdx,
        fromSlot: fromW.slotId,
        fromHandle: fromW.role.handle,
        fromPersona: fromW.persona().shortBadge,
        artifact: shortArt,
        packetSeq: seq,
      })
    })

    this.bus.recordGateFanout({
      gateLabel,
      stage: fromW.role.stage,
      fromSlot: fromW.slotId,
      fromGlyph: fromW.persona().glyph,
      fromHandle: fromW.role.handle,
      fromPersona: fromW.persona().shortBadge,
      artifact: shortArt,
      targets: targetMeta,
    })
  }

  private startNextSprintWave(): void {
    if (this.dag.waves.length === 0) return
    this.dag.activeWaveIdx = 0
    const mission = this.currentMission()
    const frontier = this.dag.frontierWaveIndices()
    const downstreamWaiting = this.dag.countDownstreamDependents()

    for (const fw of frontier) {
      const wave = this.dag.waves[fw]!
      for (const mIdx of wave.memberIndices) {
        this.workers[mIdx]!.activateFromGate({
          gateLabel: wave.gateShort,
          isKeyGate: mIdx === wave.gatekeeperIdx,
          dependentsWaiting: mIdx === wave.gatekeeperIdx ? downstreamWaiting : 0,
          fromInfo: null,
          mission,
        })
      }
    }

    const lastF = frontier[frontier.length - 1] ?? 0
    for (let wIdx = lastF + 1; wIdx < this.dag.waves.length; wIdx += 1) {
      const parentW = this.parentWaveOf(wIdx)
      const blockerIdx = this.dag.waves[parentW]!.gatekeeperIdx
      const blocker = this.workers[blockerIdx]!
      const onGate = this.dag.waves[parentW]!.gateShort
      const expectedArt = shortFilename(blocker.activeFile)
      const bPct = blocker.taskProgressPct()
      const wave = this.dag.waves[wIdx]!

      for (const mIdx of wave.memberIndices) {
        const w = this.workers[mIdx]!
        w.dagState = {
          kind: 'waiting',
          gateLabel: wave.gateShort,
          onGateLabel: onGate,
          blockerIdx,
          blockerSlot: blocker.slotId,
          blockerHandle: blocker.role.handle,
          expectedArtifact: expectedArt,
          blockerPct: bPct,
        }
        w.phase = 'exploring'
      }
    }
    this.syncStageProgressBars()
  }

  private syncWaitingPercentagesAndBars(): void {
    this.workers.forEach((w) => {
      if (w.dagState.kind === 'waiting') {
        const blocker = this.workers[w.dagState.blockerIdx]
        if (blocker) {
          w.dagState = {
            ...w.dagState,
            blockerPct: blocker.taskProgressPct(),
            expectedArtifact: shortFilename(blocker.activeFile),
          }
        }
      }
    })
    this.syncStageProgressBars()
  }

  private syncStageProgressBars(): void {
    for (const stage of ALL_STAGES) {
      const members = this.workers.filter((w) => w.role.stage === stage)
      if (members.length === 0) {
        this.bus.stageProgress[stage] = 0
      } else {
        const sum = members.reduce((acc, w) => acc + w.taskProgressPct(), 0)
        this.bus.stageProgress[stage] = Math.round(sum / members.length)
      }
    }
  }

  gateHudSummaries(): [GateHudSummary, GateHudSummary, GateHudSummary, GateHudSummary, GateHudSummary] {
    const frontier = this.dag.frontierWaveIndices()
    const summaries = ALL_STAGES.map((stage): GateHudSummary => {
      const gateLabel = GATE_SHORT[stage]!
      const wIdx = this.dag.waves.findIndex((w) => w.stage === stage)
      if (wIdx < 0) {
        return {
          gateLabel,
          stage,
          status: { kind: 'absent' },
          leadSlot: null,
          leadHandle: '-',
          progressPct: 0,
          progressFloat: 0,
          workerCount: 0,
          waitingDownstream: 0,
        }
      }
      const wave = this.dag.waves[wIdx]!
      const isFrontier = frontier.includes(wIdx)
      const gk = this.workers[wave.gatekeeperIdx]!
      const [pct, progFloat] =
        isFrontier && gk.dagState.kind === 'active'
          ? [gk.taskProgressPct(), gk.progressValue()]
          : [this.bus.stageProgress[stage]!, this.bus.stageProgress[stage]! / 100]

      const anyActive = wave.memberIndices.some((i) => this.workers[i]!.dagState.kind === 'active')
      const anyUnlocking = wave.memberIndices.some((i) => this.workers[i]!.dagState.kind === 'unlocking')
      const allDone = wave.memberIndices.every((i) => this.workers[i]!.dagState.kind === 'gate-done')

      let status: GateStatus
      if (allDone) {
        status = { kind: 'locked-done' }
      } else if (anyUnlocking) {
        status = { kind: 'unlocking-in-flight' }
      } else if (anyActive) {
        status = isFrontier ? { kind: 'active-gate' } : { kind: 'tail-finishing' }
      } else {
        const parentW = this.parentWaveOf(wIdx)
        status = { kind: 'blocked-on', parentGate: this.dag.waves[parentW]?.gateShort ?? 'G1' }
      }

      let waitingDownstream = 0
      if (isFrontier) {
        waitingDownstream = this.dag.countDownstreamDependents()
      }

      return {
        gateLabel,
        stage,
        status,
        leadSlot: gk.slotId,
        leadHandle: gk.role.handle,
        progressPct: pct,
        progressFloat: progFloat,
        workerCount: wave.memberIndices.length,
        waitingDownstream,
      }
    })
    return summaries as [GateHudSummary, GateHudSummary, GateHudSummary, GateHudSummary, GateHudSummary]
  }
}
