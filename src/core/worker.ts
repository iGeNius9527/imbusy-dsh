/**
 * Autonomous Agent Worker (`AgentWorker`):
 * Bounded causal task execution, streaming character budget, self-healing debug cycles,
 * HD multi-modal deliverable blocks (`Code`, `Text`, `Image`, `Video`, `Audio`),
 * and fixed-capacity O(1) semantic transcript ring buffer.
 */
import type { AgentModality, CodeLang } from '../types.ts'
import {
  AUDIO_SYNTH_TASKS,
  CODE_SNIPPETS,
  ENGINEERING_DOCS,
  IMAGE_SYNTH_TASKS,
  SELF_HEAL_EVENTS,
  TASK_PROMPTS,
  TEXT_SCRIPT_TASKS,
  THINKING_TEMPLATES,
  VIDEO_RENDER_TASKS,
  verificationCommand,
} from './corpus.ts'
import type { DagNodeState } from './dag.ts'
import { modalityFromArtifactPath, shortFilename, type ModalityTelemetry } from './modality.ts'
import type { MissionSpec, RoleSpec } from './missions.ts'
import { ALL_PERSONAS, type PersonaSpec, type ToolKind } from './personas.ts'
import { AsymptoticProgress } from './progress.ts'
import type { FastRng } from './rng.ts'

export const MAX_SCROLLBACK_ROWS = 110

export type AgentPhase = 'thinking' | 'exploring' | 'coding' | 'documenting' | 'verifying' | 'syncing'

export function phaseBadge(phase: AgentPhase): string {
  switch (phase) {
    case 'thinking':
      return 'THINK'
    case 'exploring':
      return 'READ'
    case 'coding':
      return 'DIFF'
    case 'documenting':
      return 'DOC'
    case 'verifying':
      return 'TEST'
    case 'syncing':
      return 'SYNC'
  }
}

export type TranscriptRow =
  | { readonly kind: 'blank'; readonly id: number }
  | { readonly kind: 'prompt'; readonly id: number; readonly text: string }
  | {
      readonly kind: 'gate-unblocked'
      readonly id: number
      readonly gateLabel: string
      readonly fromSlot: number
      readonly fromHandle: string
      readonly fromPersona: string
      readonly artifact: string
    }
  | {
      readonly kind: 'gate-completed'
      readonly id: number
      readonly gateLabel: string
      readonly artifact: string
      readonly unlockedDesc: string
    }
  | {
      readonly kind: 'thinking-header'
      readonly id: number
      readonly verbIdx: number
      readonly secsTenths: number
    }
  | { readonly kind: 'thinking-trace'; readonly id: number; readonly text: string }
  | {
      readonly kind: 'tool'
      readonly id: number
      readonly toolKind: ToolKind
      readonly target: string
      readonly added: number
      readonly removed: number
    }
  | {
      readonly kind: 'code'
      readonly id: number
      readonly lang: CodeLang
      readonly lineNo: number | null
      readonly raw: string
    }
  | {
      readonly kind: 'shell-out'
      readonly id: number
      readonly text: string
      readonly isOk: boolean
      readonly isErr: boolean
    }
  | { readonly kind: 'commit'; readonly id: number; readonly hash: string; readonly summary: string }
  | {
      readonly kind: 'prose-section'
      readonly id: number
      readonly heading?: string
      readonly body: string
    }
  | {
      readonly kind: 'image-canvas'
      readonly id: number
      readonly paletteId: number
      readonly width: number
      readonly height: number
      readonly steps: number
      readonly sampler: string
      readonly caption: string
    }
  | {
      readonly kind: 'video-filmstrip'
      readonly id: number
      readonly fps: number
      readonly frames: number
      readonly secsTenths: number
      readonly shots: readonly { readonly note: string; readonly seed: number }[]
    }
  | {
      readonly kind: 'audio-waveform'
      readonly id: number
      readonly khz: number
      readonly lufsTenths: number
      readonly secsTenths: number
      readonly stems: readonly { readonly label: string; readonly seed: number }[]
    }
  | {
      readonly kind: 'modality-export'
      readonly id: number
      readonly modality: AgentModality
      readonly uri: string
      readonly caption: string
    }

interface QueuedStep {
  readonly phase: AgentPhase
  readonly row: TranscriptRow
  readonly pauseMs: number
  readonly streamChars: boolean
}

export interface CompletedArtifact {
  readonly artifact: string
  readonly added: number
  readonly removed: number
  readonly summary: string
  readonly verifiedTests: number
}

function fillTemplate(tpl: string, vars: { file: string; peer: string; artifact: string }): string {
  return tpl
    .replaceAll('{file}', vars.file)
    .replaceAll('{peer}', vars.peer)
    .replaceAll('{artifact}', vars.artifact)
}

function rowStreamLength(row: TranscriptRow): number {
  switch (row.kind) {
    case 'prompt':
    case 'thinking-trace':
    case 'shell-out':
      return row.text.length
    case 'code':
      return row.raw.length
    case 'prose-section':
      return row.body.length
    default:
      return 0
  }
}

export class AgentWorker {
  readonly slotId: number
  role: RoleSpec
  personaIdx: number
  modelIdx: number
  readonly sessionCode: string
  activeFile: string
  phase: AgentPhase = 'exploring'

  dagState: DagNodeState = {
    kind: 'active',
    gateLabel: 'G1',
    isKeyGate: false,
    dependentsWaiting: 0,
  }
  progress: AsymptoticProgress
  private pendingCompletion: CompletedArtifact | null = null
  private totalCycleSteps = 1
  private completedCycleSteps = 0

  rows: TranscriptRow[] = []
  private queue: QueuedStep[] = []
  activeStep: { readonly step: QueuedStep; revealedChars: number } | null = null
  private waitMs = 0
  private charBudgetFp = 0
  private charsPerSec: number

  spinnerTick: number
  private spinnerAccumMs = 0
  pulseMs = 0

  contextPct: number
  tokensK: number
  diffAdded: number
  diffRemoved: number
  modalityTelemetry: ModalityTelemetry
  planStep: number

  private nextRowId = 1
  private readonly rng: FastRng

  constructor(slotId: number, role: RoleSpec, personaIdx: number, mission: MissionSpec, rng: FastRng) {
    this.slotId = slotId
    this.role = role
    this.personaIdx = personaIdx % ALL_PERSONAS.length
    const p = ALL_PERSONAS[this.personaIdx]!
    this.modelIdx = rng.below(p.models.length)
    this.sessionCode = `${rng.rangeInclusive(16, 254).toString(16).padStart(2, '0')}${String.fromCharCode(97 + (slotId % 6))}`
    this.activeFile = this.pickRelevantFile(role, mission, rng)
    this.charsPerSec = rng.rangeInclusive(75, 165)
    this.diffAdded = rng.rangeInclusive(14, 180)
    this.diffRemoved = rng.rangeInclusive(3, 52)
    this.progress = new AsymptoticProgress(slotId * 1.37)
    this.spinnerTick = rng.below(16)
    this.contextPct = rng.rangeInclusive(18, 76)
    this.tokensK = rng.rangeInclusive(120, 940) / 10
    this.modalityTelemetry = { kind: 'code-diff', added: this.diffAdded, removed: this.diffRemoved }
    this.planStep = rng.rangeInclusive(1, 4)
    this.rng = rng
  }

  private allocId(): number {
    const id = this.nextRowId
    this.nextRowId += 1
    return id
  }

  private pickRelevantFile(role: RoleSpec, mission: MissionSpec, rng: FastRng): string {
    if (role.modality !== 'code') {
      const match = mission.artifacts.find((a) => modalityFromArtifactPath(a) === role.modality)
      if (match) return match
      if (role.modality === 'text') return TEXT_SCRIPT_TASKS[rng.below(TEXT_SCRIPT_TASKS.length)]!.defaultPath
      if (role.modality === 'image') return IMAGE_SYNTH_TASKS[rng.below(IMAGE_SYNTH_TASKS.length)]!.defaultPath
      if (role.modality === 'video') return VIDEO_RENDER_TASKS[rng.below(VIDEO_RENDER_TASKS.length)]!.defaultPath
      return AUDIO_SYNTH_TASKS[rng.below(AUDIO_SYNTH_TASKS.length)]!.defaultPath
    }
    if (mission.artifacts.length > 0) {
      return mission.artifacts[(this.slotId - 1 + rng.below(2)) % mission.artifacts.length]!
    }
    return CODE_SNIPPETS[rng.below(CODE_SNIPPETS.length)]!.defaultPath
  }

  persona(): PersonaSpec {
    return ALL_PERSONAS[this.personaIdx % ALL_PERSONAS.length]!
  }

  effectiveModality(): AgentModality {
    const p = this.persona()
    return p.modality !== 'code' ? p.modality : this.role.modality
  }

  setPersona(personaIdx: number): void {
    this.personaIdx = ((personaIdx % ALL_PERSONAS.length) + ALL_PERSONAS.length) % ALL_PERSONAS.length
    const p = this.persona()
    this.modelIdx = this.rng.below(p.models.length)
  }

  cyclePersona(reverse = false): void {
    const delta = reverse ? ALL_PERSONAS.length - 1 : 1
    this.setPersona(this.personaIdx + delta)
  }

  progressValue(): number {
    return this.progress.value()
  }

  taskProgressPct(): number {
    if (this.dagState.kind === 'gate-done') return 100
    if (this.dagState.kind === 'waiting' || this.dagState.kind === 'unlocking') return 0
    return this.progress.pct()
  }

  pushRow(row: TranscriptRow): void {
    if (this.rows.length >= MAX_SCROLLBACK_ROWS) {
      this.rows.shift()
    }
    this.rows.push(row)
  }

  unshiftRow(row: TranscriptRow): void {
    if (this.rows.length >= MAX_SCROLLBACK_ROWS) {
      this.rows.pop()
    }
    this.rows.unshift(row)
  }

  initForDagState(params: {
    readonly state: DagNodeState
    readonly mission: MissionSpec
    readonly upstreamPeer: string
    readonly upstreamArtifact: string
    readonly prewarmProgressPct: number
    readonly unlockedDescIfDone: string
  }): void {
    this.rows = []
    this.queue = []
    this.activeStep = null
    this.pendingCompletion = null
    this.waitMs = 0

    let finalState = params.state
    if (finalState.kind === 'gate-done') {
      this.enqueueBoundedTask(params.mission, params.upstreamPeer, params.upstreamArtifact)
      while (this.queue.length > 0) {
        const step = this.queue.shift()!
        this.phase = step.phase
        this.pushRow(step.row)
      }
      const lockedFile = shortFilename(this.activeFile)
      if (!finalState.artifact) {
        finalState = { ...finalState, artifact: lockedFile }
      }
      this.completedCycleSteps = this.totalCycleSteps
      this.progress.markCompletedInstantly()
      this.phase = 'syncing'
      this.pushRow({
        kind: 'gate-completed',
        id: this.allocId(),
        gateLabel: finalState.gateLabel,
        artifact: lockedFile,
        unlockedDesc: params.unlockedDescIfDone,
      })
    } else if (finalState.kind === 'active') {
      this.enqueueBoundedTask(params.mission, params.upstreamPeer, params.upstreamArtifact)
      const targetDone = Math.min(
        Math.max(0, this.totalCycleSteps - 3),
        Math.floor((this.totalCycleSteps * params.prewarmProgressPct) / 100),
      )
      for (let i = 0; i < targetDone; i += 1) {
        const step = this.queue.shift()
        if (!step) break
        this.phase = step.phase
        this.pushRow(step.row)
        this.completedCycleSteps += 1
      }
      const nextStep = this.queue.shift()
      if (nextStep) {
        this.phase = nextStep.phase
        this.activeStep = { step: nextStep, revealedChars: this.rng.rangeInclusive(6, 20) }
      }
      const initPos = Math.max(0.05, Math.min(0.82, params.prewarmProgressPct / 100))
      this.progress = AsymptoticProgress.withInitialPos(this.slotId * 1.73, initPos)
    } else {
      this.enqueueWaitingPrep(params.mission)
      while (this.queue.length > 0) {
        const step = this.queue.shift()!
        this.phase = step.phase
        this.pushRow(step.row)
      }
      this.phase = 'exploring'
      this.completedCycleSteps = 0
      this.totalCycleSteps = 1
      this.progress.reset(this.slotId * 1.91)
    }

    this.dagState = finalState
  }

  beginUnlocking(params: {
    readonly gateLabel: string
    readonly fromIdx: number
    readonly fromSlot: number
    readonly fromHandle: string
    readonly fromPersona: string
    readonly artifact: string
    readonly packetSeq: number
  }): void {
    this.dagState = {
      kind: 'unlocking',
      gateLabel: params.gateLabel,
      fromIdx: params.fromIdx,
      fromSlot: params.fromSlot,
      fromHandle: params.fromHandle,
      fromPersona: params.fromPersona,
      artifact: params.artifact,
      packetSeq: params.packetSeq,
    }
    this.phase = 'syncing'
  }

  activateFromGate(params: {
    readonly gateLabel: string
    readonly isKeyGate: boolean
    readonly dependentsWaiting: number
    readonly fromInfo: {
      readonly gateLabel: string
      readonly fromSlot: number
      readonly fromHandle: string
      readonly fromPersona: string
      readonly artifact: string
    } | null
    readonly mission: MissionSpec
  }): void {
    this.pulseMs = 1800
    this.queue = []
    this.activeStep = null
    this.pendingCompletion = null
    this.waitMs = 0
    this.progress.reset(this.rng.nextFloat() * Math.PI * 2)

    let peerHandle = '@arch'
    let refArtifact = shortFilename(this.activeFile)
    if (params.fromInfo) {
      this.pushRow({ kind: 'blank', id: this.allocId() })
      this.pushRow({
        kind: 'gate-unblocked',
        id: this.allocId(),
        gateLabel: params.fromInfo.gateLabel,
        fromSlot: params.fromInfo.fromSlot,
        fromHandle: params.fromInfo.fromHandle,
        fromPersona: params.fromInfo.fromPersona,
        artifact: params.fromInfo.artifact,
      })
      peerHandle = params.fromInfo.fromHandle
      refArtifact = params.fromInfo.artifact
    }

    this.enqueueBoundedTask(params.mission, peerHandle, refArtifact)
    this.dagState = {
      kind: 'active',
      gateLabel: params.gateLabel,
      isKeyGate: params.isKeyGate,
      dependentsWaiting: params.dependentsWaiting,
    }
  }

  markGateDone(gateLabel: string, unlockedCount: number, unlockedDesc: string): void {
    this.pulseMs = 1600
    this.phase = 'syncing'
    this.progress.markCompletedInstantly()
    const art = shortFilename(this.activeFile)
    this.pushRow({
      kind: 'gate-completed',
      id: this.allocId(),
      gateLabel,
      artifact: art,
      unlockedDesc,
    })
    this.dagState = {
      kind: 'gate-done',
      gateLabel,
      artifact: art,
      unlockedCount,
    }
  }

  private enqueueWaitingPrep(mission: MissionSpec): void {
    this.queue = []
    const ctxFile = mission.artifacts[0] ?? this.activeFile
    this.queue.push({
      phase: 'exploring',
      row: { kind: 'tool', id: this.allocId(), toolKind: 'read', target: ctxFile, added: 0, removed: 0 },
      pauseMs: 60,
      streamChars: false,
    })
    this.queue.push({
      phase: 'thinking',
      row: {
        kind: 'thinking-trace',
        id: this.allocId(),
        text: `Workspace indexed (${mission.repoName}@${mission.branch}); awaiting upstream key-gate contract...`,
      },
      pauseMs: 80,
      streamChars: false,
    })
  }

  private enqueueBoundedTask(mission: MissionSpec, upstreamPeer: string, upstreamArtifact: string): void {
    this.queue = []
    const modality = this.effectiveModality()
    const p = this.persona()

    if (modality !== 'code') {
      this.enqueueMultimodalTask(modality, upstreamPeer, upstreamArtifact)
      this.totalCycleSteps = Math.max(1, this.queue.length)
      this.completedCycleSteps = 0
      return
    }

    this.activeFile = this.pickRelevantFile(this.role, mission, this.rng)
    const vars = { file: this.activeFile, peer: upstreamPeer, artifact: upstreamArtifact }
    const promptTpl = TASK_PROMPTS[this.rng.below(TASK_PROMPTS.length)]!
    this.queue.push({
      phase: 'thinking',
      row: { kind: 'prompt', id: this.allocId(), text: fillTemplate(promptTpl, vars) },
      pauseMs: 140,
      streamChars: true,
    })

    // Exploring & reading context
    this.queue.push({
      phase: 'exploring',
      row: { kind: 'tool', id: this.allocId(), toolKind: 'read', target: this.activeFile, added: 0, removed: 0 },
      pauseMs: 130,
      streamChars: false,
    })

    // Reasoning trace
    this.queue.push({
      phase: 'thinking',
      row: {
        kind: 'thinking-header',
        id: this.allocId(),
        verbIdx: this.rng.below(p.thinkingVerbs.length),
        secsTenths: this.rng.rangeInclusive(12, 48),
      },
      pauseMs: 100,
      streamChars: false,
    })
    for (let i = 0; i < 2; i += 1) {
      const traceTpl = THINKING_TEMPLATES[(this.slotId + i + this.rng.below(THINKING_TEMPLATES.length)) % THINKING_TEMPLATES.length]!
      this.queue.push({
        phase: 'thinking',
        row: { kind: 'thinking-trace', id: this.allocId(), text: fillTemplate(traceTpl, vars) },
        pauseMs: 110,
        streamChars: true,
      })
    }

    if (this.role.prefersDocs && this.rng.below(3) === 0) {
      const doc = ENGINEERING_DOCS[this.rng.below(ENGINEERING_DOCS.length)]!
      this.queue.push({
        phase: 'documenting',
        row: { kind: 'tool', id: this.allocId(), toolKind: 'write', target: this.activeFile, added: doc.lines.length, removed: 0 },
        pauseMs: 120,
        streamChars: false,
      })
      doc.lines.forEach((line, i) => {
        this.queue.push({
          phase: 'documenting',
          row: { kind: 'code', id: this.allocId(), lang: 'markdown', lineNo: i + 1, raw: line },
          pauseMs: 65,
          streamChars: line.length > 0,
        })
      })
      this.diffAdded = doc.lines.length
      this.diffRemoved = 0
    } else {
      const matching = CODE_SNIPPETS.filter((s) => s.lang === this.role.primaryLang)
      const snippet =
        matching.length > 0
          ? matching[this.rng.below(matching.length)]!
          : CODE_SNIPPETS[this.rng.below(CODE_SNIPPETS.length)]!

      this.queue.push({
        phase: 'coding',
        row: {
          kind: 'tool',
          id: this.allocId(),
          toolKind: 'edit',
          target: this.activeFile,
          added: snippet.added,
          removed: snippet.removed,
        },
        pauseMs: 130,
        streamChars: false,
      })

      let lineCursor = snippet.startLine
      for (const raw of snippet.lines) {
        const isHeader = raw.startsWith('@@')
        const isDel = raw.startsWith('-')
        const lineNo = isHeader ? null : lineCursor
        if (!isHeader && !isDel) lineCursor += 1
        this.queue.push({
          phase: 'coding',
          row: { kind: 'code', id: this.allocId(), lang: snippet.lang, lineNo, raw },
          pauseMs: 55,
          streamChars: true,
        })
      }
      this.diffAdded = snippet.added
      this.diffRemoved = snippet.removed
    }

    this.modalityTelemetry = { kind: 'code-diff', added: this.diffAdded, removed: this.diffRemoved }

    // Occasional self-healing compiler/test diagnostic drama before green pass!
    if (this.rng.below(4) === 0) {
      const heal = SELF_HEAL_EVENTS[this.rng.below(SELF_HEAL_EVENTS.length)]!
      this.queue.push({
        phase: 'verifying',
        row: { kind: 'shell-out', id: this.allocId(), text: heal[0], isOk: false, isErr: true },
        pauseMs: 190,
        streamChars: false,
      })
      this.queue.push({
        phase: 'thinking',
        row: { kind: 'thinking-trace', id: this.allocId(), text: heal[1] },
        pauseMs: 130,
        streamChars: true,
      })
      this.queue.push({
        phase: 'coding',
        row: { kind: 'code', id: this.allocId(), lang: this.role.primaryLang, lineNo: null, raw: heal[2] },
        pauseMs: 90,
        streamChars: true,
      })
    }

    // Verification suite & commit
    const verify = verificationCommand(this.role.primaryLang)
    this.queue.push({
      phase: 'verifying',
      row: { kind: 'tool', id: this.allocId(), toolKind: 'bash', target: verify.cmd, added: 0, removed: 0 },
      pauseMs: 150,
      streamChars: false,
    })
    for (const outLine of verify.output) {
      this.queue.push({
        phase: 'verifying',
        row: { kind: 'shell-out', id: this.allocId(), text: outLine, isOk: outLine.includes('✓') || outLine.includes('PASS'), isErr: false },
        pauseMs: 85,
        streamChars: false,
      })
    }

    const commitHash = this.rng.rangeInclusive(0x1000000, 0xfffffff).toString(16)
    const shortArt = shortFilename(this.activeFile)
    this.queue.push({
      phase: 'syncing',
      row: {
        kind: 'commit',
        id: this.allocId(),
        hash: commitHash,
        summary: `feat(${this.role.handle.slice(1)}): verify & lock ${shortArt}`,
      },
      pauseMs: 140,
      streamChars: false,
    })

    this.totalCycleSteps = Math.max(1, this.queue.length)
    this.completedCycleSteps = 0
    this.pendingCompletion = {
      artifact: this.activeFile,
      added: this.diffAdded,
      removed: this.diffRemoved,
      summary: `Verified ${shortArt}`,
      verifiedTests: this.rng.rangeInclusive(6, 28),
    }
  }

  private enqueueMultimodalTask(modality: AgentModality, upstreamPeer: string, upstreamArtifact: string): void {
    const vars = { file: this.activeFile, peer: upstreamPeer, artifact: upstreamArtifact }
    if (modality === 'text') {
      const task = TEXT_SCRIPT_TASKS[this.rng.below(TEXT_SCRIPT_TASKS.length)]!
      this.activeFile = task.defaultPath
      this.modalityTelemetry = { kind: 'text-draft', words: task.words, sections: task.sections }
      this.queue.push({
        phase: 'thinking',
        row: { kind: 'prompt', id: this.allocId(), text: fillTemplate(task.prompt, vars) },
        pauseMs: 140,
        streamChars: true,
      })
      for (const blk of task.blocks) {
        this.queue.push({
          phase: 'documenting',
          row: { kind: 'prose-section', id: this.allocId(), heading: blk.heading, body: blk.body },
          pauseMs: 180,
          streamChars: true,
        })
      }
      this.queue.push({
        phase: 'syncing',
        row: {
          kind: 'modality-export',
          id: this.allocId(),
          modality: 'text',
          uri: task.defaultPath,
          caption: `Locked ${task.words} words across ${task.sections} beats`,
        },
        pauseMs: 140,
        streamChars: false,
      })
    } else if (modality === 'image') {
      const task = IMAGE_SYNTH_TASKS[this.rng.below(IMAGE_SYNTH_TASKS.length)]!
      this.activeFile = task.defaultPath
      this.modalityTelemetry = { kind: 'image-canvas', width: task.width, height: task.height, steps: task.steps }
      this.queue.push({
        phase: 'thinking',
        row: { kind: 'prompt', id: this.allocId(), text: task.prompt },
        pauseMs: 150,
        streamChars: true,
      })
      this.queue.push({
        phase: 'exploring',
        row: { kind: 'tool', id: this.allocId(), toolKind: 'mcp', target: `flux.sample(${task.sampler}, ${task.steps} steps)`, added: 0, removed: 0 },
        pauseMs: 160,
        streamChars: false,
      })
      this.queue.push({
        phase: 'coding',
        row: {
          kind: 'image-canvas',
          id: this.allocId(),
          paletteId: task.paletteId,
          width: task.width,
          height: task.height,
          steps: task.steps,
          sampler: task.sampler,
          caption: task.caption,
        },
        pauseMs: 360,
        streamChars: false,
      })
      this.queue.push({
        phase: 'syncing',
        row: { kind: 'modality-export', id: this.allocId(), modality: 'image', uri: task.defaultPath, caption: task.caption },
        pauseMs: 150,
        streamChars: false,
      })
    } else if (modality === 'video') {
      const task = VIDEO_RENDER_TASKS[this.rng.below(VIDEO_RENDER_TASKS.length)]!
      this.activeFile = task.defaultPath
      this.modalityTelemetry = { kind: 'video-clip', frames: task.frames, fps: task.fps, secsTenths: task.secsTenths }
      this.queue.push({
        phase: 'thinking',
        row: { kind: 'prompt', id: this.allocId(), text: fillTemplate(task.prompt, vars) },
        pauseMs: 150,
        streamChars: true,
      })
      this.queue.push({
        phase: 'coding',
        row: {
          kind: 'video-filmstrip',
          id: this.allocId(),
          fps: task.fps,
          frames: task.frames,
          secsTenths: task.secsTenths,
          shots: task.shots,
        },
        pauseMs: 380,
        streamChars: false,
      })
      this.queue.push({
        phase: 'syncing',
        row: {
          kind: 'modality-export',
          id: this.allocId(),
          modality: 'video',
          uri: task.defaultPath,
          caption: `${task.frames}f @ ${task.fps}fps ProRes4444 locked`,
        },
        pauseMs: 150,
        streamChars: false,
      })
    } else {
      const task = AUDIO_SYNTH_TASKS[this.rng.below(AUDIO_SYNTH_TASKS.length)]!
      this.activeFile = task.defaultPath
      this.modalityTelemetry = { kind: 'audio-master', khz: task.khz, lufsTenths: task.lufsTenths, secsTenths: task.secsTenths }
      this.queue.push({
        phase: 'thinking',
        row: { kind: 'prompt', id: this.allocId(), text: fillTemplate(task.prompt, vars) },
        pauseMs: 150,
        streamChars: true,
      })
      this.queue.push({
        phase: 'coding',
        row: {
          kind: 'audio-waveform',
          id: this.allocId(),
          khz: task.khz,
          lufsTenths: task.lufsTenths,
          secsTenths: task.secsTenths,
          stems: task.stems,
        },
        pauseMs: 360,
        streamChars: false,
      })
      this.queue.push({
        phase: 'syncing',
        row: {
          kind: 'modality-export',
          id: this.allocId(),
          modality: 'audio',
          uri: task.defaultPath,
          caption: `${task.khz}kHz Stereo Master (${(task.lufsTenths / 10).toFixed(1)} LUFS)`,
        },
        pauseMs: 150,
        streamChars: false,
      })
    }

    this.pendingCompletion = {
      artifact: this.activeFile,
      added: 24,
      removed: 2,
      summary: `Exported ${shortFilename(this.activeFile)}`,
      verifiedTests: 8,
    }
  }

  tick(dtMs: number): { readonly dirty: boolean; readonly completed: CompletedArtifact | null } {
    if (dtMs <= 0) return { dirty: false, completed: null }
    let dirty = false

    if (this.pulseMs > 0) {
      this.pulseMs = Math.max(0, this.pulseMs - dtMs)
      dirty = true
    }

    this.spinnerAccumMs += dtMs
    if (this.spinnerAccumMs >= 110) {
      this.spinnerTick = (this.spinnerTick + 1) % 64
      this.spinnerAccumMs %= 110
      dirty = true
    }

    if (this.dagState.kind !== 'active') {
      return { dirty, completed: null }
    }

    const stepHint = this.completedCycleSteps / Math.max(1, this.totalCycleSteps)
    const speedFactor = this.phase === 'thinking' || this.phase === 'exploring' ? 0.65 : 1.35
    const finishSnapped = this.progress.tick(dtMs, speedFactor, stepHint)
    dirty = true

    if (finishSnapped && this.pendingCompletion) {
      const done = this.pendingCompletion
      this.pendingCompletion = null
      return { dirty: true, completed: done }
    }

    if (this.progress.isFinishing()) {
      return { dirty, completed: null }
    }

    if (this.waitMs > 0) {
      this.waitMs = Math.max(0, this.waitMs - dtMs)
      return { dirty, completed: null }
    }

    if (!this.activeStep) {
      const next = this.queue.shift()
      if (!next) {
        this.progress.beginFinishSnap()
        return { dirty: true, completed: null }
      }
      this.phase = next.phase
      if (!next.streamChars || rowStreamLength(next.row) === 0) {
        this.pushRow(next.row)
        this.completedCycleSteps += 1
        this.tokensK = Math.round((this.tokensK + 0.4) * 10) / 10
        this.waitMs = next.pauseMs
        return { dirty: true, completed: null }
      }
      this.activeStep = { step: next, revealedChars: 1 }
      return { dirty: true, completed: null }
    }

    // Stream characters smoothly
    this.charBudgetFp += this.charsPerSec * dtMs
    const addChars = Math.floor(this.charBudgetFp / 1000)
    this.charBudgetFp %= 1000
    if (addChars > 0) {
      const targetLen = rowStreamLength(this.activeStep.step.row)
      this.activeStep.revealedChars += addChars
      if (this.activeStep.revealedChars >= targetLen) {
        this.pushRow(this.activeStep.step.row)
        this.waitMs = this.activeStep.step.pauseMs
        this.activeStep = null
        this.completedCycleSteps += 1
        this.tokensK = Math.round((this.tokensK + 0.6) * 10) / 10
      }
    }

    return { dirty, completed: null }
  }
}
