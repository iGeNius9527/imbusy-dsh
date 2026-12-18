/**
 * First-class Multi-Modal Agent Capabilities & Domain-Native Telemetry Primitives.
 */
import type { AgentModality, MissionKind, PipelineStage } from '../types.ts'

export const ALL_MODALITIES: readonly AgentModality[] = ['code', 'text', 'image', 'video', 'audio']

export function modalityBadge(modality: AgentModality): string {
  switch (modality) {
    case 'code':
      return 'CODE'
    case 'text':
      return 'TEXT'
    case 'image':
      return 'IMG'
    case 'video':
      return 'VID'
    case 'audio':
      return 'AUD'
  }
}

export function modalityIcon(modality: AgentModality): string {
  switch (modality) {
    case 'code':
      return '⌘'
    case 'text':
      return '¶'
    case 'image':
      return '◩'
    case 'video':
      return '▶'
    case 'audio':
      return '♫'
  }
}

export function modalityFromArtifactPath(path: string): AgentModality {
  const lower = path.toLowerCase()
  if (lower.endsWith('.png') || lower.endsWith('.webp') || lower.endsWith('.exr') || lower.endsWith('.jpg')) {
    return 'image'
  }
  if (lower.endsWith('.mp4') || lower.endsWith('.mov') || lower.endsWith('.webm')) {
    return 'video'
  }
  if (lower.endsWith('.wav') || lower.endsWith('.flac') || lower.endsWith('.ogg') || lower.endsWith('.mp3')) {
    return 'audio'
  }
  if (
    lower.endsWith('.txt')
    || lower.endsWith('.fountain')
    || lower.includes('script')
    || lower.includes('copy')
    || lower.includes('brief')
  ) {
    return 'text'
  }
  return 'code'
}

export type ModalityTelemetry =
  | { readonly kind: 'code-diff'; readonly added: number; readonly removed: number }
  | { readonly kind: 'text-draft'; readonly words: number; readonly sections: number }
  | { readonly kind: 'image-canvas'; readonly width: number; readonly height: number; readonly steps: number }
  | { readonly kind: 'video-clip'; readonly frames: number; readonly fps: number; readonly secsTenths: number }
  | { readonly kind: 'audio-master'; readonly khz: number; readonly lufsTenths: number; readonly secsTenths: number }

export function telemetryCompactBadge(t: ModalityTelemetry): string {
  switch (t.kind) {
    case 'code-diff':
      return `+${t.added}/-${t.removed}`
    case 'text-draft':
      return `${t.words}w · ${t.sections}§`
    case 'image-canvas':
      return `${t.width}×${t.height} · ${t.steps}st`
    case 'video-clip':
      return `${(t.secsTenths / 10).toFixed(1)}s@${t.fps}fps`
    case 'audio-master':
      return `${t.khz}kHz · ${(t.secsTenths / 10).toFixed(1)}s (${(t.lufsTenths / 10).toFixed(1)}LUFS)`
  }
}

export const ALL_STAGES: readonly PipelineStage[] = [0, 1, 2, 3, 4]
export const GATE_SHORT: readonly [string, string, string, string, string] = ['G1', 'G2', 'G3', 'G4', 'G5']
export const GATE_LABELS: readonly [string, string, string, string, string] = [
  'G1:SPEC',
  'G2:CORE',
  'G3:API',
  'G4:UI',
  'G5:QA',
]

export function stageShortName(stage: PipelineStage): string {
  switch (stage) {
    case 0:
      return 'SPEC'
    case 1:
      return 'CORE'
    case 2:
      return 'API/SDK'
    case 3:
      return 'UI/DOCS'
    case 4:
      return 'QA/SHIP'
  }
}

export function stageStudioShortName(stage: PipelineStage, kind: MissionKind): string {
  if (kind === 'engineering') return stageShortName(stage)
  switch (stage) {
    case 0:
      return 'SCRIPT'
    case 1:
      return 'VISUAL'
    case 2:
      return 'AV-SYN'
    case 3:
      return 'WEB/UX'
    case 4:
      return 'MASTER'
  }
}

export function nextDownstreamStage(stage: PipelineStage): PipelineStage {
  switch (stage) {
    case 0:
      return 1
    case 1:
      return 2
    case 2:
      return 3
    case 3:
      return 4
    case 4:
      return 1
  }
}

export function shortFilename(path: string): string {
  const idx = path.lastIndexOf('/')
  return idx >= 0 ? path.slice(idx + 1) : path
}
