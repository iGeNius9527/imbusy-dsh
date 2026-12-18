/**
 * Shared pure types, configuration contract, collaboration view identifiers,
 * and Host <-> Client RPC payloads for `imbusy-dsh`.
 */

import type { Mode, SceneId } from './core/desk/catalog.ts'

export interface DeskConfig {
  readonly mode?: Mode
  readonly scene?: SceneId | 'work'
  readonly size?: number
  readonly classic?: boolean
}

export type CollabViewId = 'book' | 'observatory' | 'kanban' | 'jira' | 'workflow' | 'dock' | 'minimal'

export type CollabPerspective = 'story-tree' | 'task-centric' | 'workflow-centric' | 'swarm'

export type LayoutStrategyId = 'bsp' | 'grid' | 'spotlight'

export type ThemeSlug =
  | 'dsh-auto'
  | 'tokyo-night'
  | 'light'
  | 'catppuccin'
  | 'latte'
  | 'vercel'
  | 'kanagawa'
  | 'gruvbox'
  | 'nord'

export type AgentModality = 'code' | 'text' | 'image' | 'video' | 'audio'

export type MissionKind = 'engineering' | 'multimodal-studio'

export type PipelineStage = 0 | 1 | 2 | 3 | 4

export type CodeLang =
  | 'rust'
  | 'typescript'
  | 'go'
  | 'python'
  | 'cpp'
  | 'zig'
  | 'swift'
  | 'kotlin'
  | 'sql'
  | 'proto'
  | 'wgsl'
  | 'shell'
  | 'markdown'

export interface CustomMissionInput {
  readonly id: string
  readonly kind?: MissionKind
  readonly ticketPrefix: string
  readonly company: string
  readonly repoName: string
  readonly branch: string
  readonly sprintGoal: string
  readonly milestones: readonly string[]
  readonly artifacts: readonly string[]
}

/**
 * Validated plugin configuration declared in `cordis.yml` / `cordis.patch.yml`.
 * Follows DeepSeek Harness's zero-hardcoded-tunables rule.
 */
export interface ImbusyConfig {
  readonly defaultScene?: SceneId
  readonly defaultMode?: Mode
  readonly defaultTeamSize?: number
  readonly defaultAgents: number
  readonly defaultBoard: CollabViewId
  readonly defaultTheme: ThemeSlug
  readonly defaultMission: string
  readonly defaultLayout: LayoutStrategyId
  readonly speedMultiplier: number
  readonly ecoMode: boolean
  readonly stealthMode: boolean
  readonly useWorkspaceRepo: boolean
  readonly allowedPersonas: readonly string[]
  readonly customMissions: readonly CustomMissionInput[]
}

export interface WorkspaceRepoIdentity {
  readonly detected: boolean
  readonly repoName: string
  readonly branch: string
}

export interface DeskPosition {
  readonly round: number
  readonly time: number
}

export type RemoteTheaterCommand =
  | { readonly kind: 'seek-desk'; readonly position: DeskPosition }
  | { readonly kind: 'set-desk'; readonly config: DeskConfig }
  | { readonly kind: 'set-board'; readonly board: CollabViewId }
  | { readonly kind: 'set-theme'; readonly theme: ThemeSlug }
  | { readonly kind: 'toggle-polarity' }
  | { readonly kind: 'set-mission'; readonly missionId: string }
  | { readonly kind: 'set-layout'; readonly layout: LayoutStrategyId }
  | { readonly kind: 'set-agents'; readonly count: number }
  | { readonly kind: 'set-speed'; readonly speed: number }
  | { readonly kind: 'set-paused'; readonly paused: boolean }
  | { readonly kind: 'set-stealth'; readonly stealth: boolean }
  | { readonly kind: 'set-eco'; readonly eco: boolean }
  | { readonly kind: 'reroll'; readonly count?: number }
  | { readonly kind: 'shuffle-personas' }
  | { readonly kind: 'add-custom-mission'; readonly mission: CustomMissionInput }

export interface HostBridgeSnapshot {
  readonly position?: DeskPosition
  readonly desk?: DeskConfig
  readonly recent?: readonly { readonly seq: number; readonly command: RemoteTheaterCommand }[]
  readonly revision: number
  readonly config: ImbusyConfig
  readonly workspaceRepo: WorkspaceRepoIdentity
  readonly activeState: {
    readonly agentCount: number
    readonly board: CollabViewId
    readonly theme: ThemeSlug
    readonly missionId: string
    readonly layout: LayoutStrategyId
    readonly speed: number
    readonly paused: boolean
    readonly stealth: boolean
    readonly eco: boolean
    readonly sprintNumber: number
    readonly commitsLanded: number
    readonly testsPassed: number
    readonly totalAdded: number
    readonly totalRemoved: number
    readonly headline: string
  }
  readonly lastCommand?: {
    readonly seq: number
    readonly command: RemoteTheaterCommand
  }
}

export const RPC_CHANNEL = '/api'
export const RPC_GET_STATE = 'imbusy-dsh/get-state'
export const RPC_DISPATCH = 'imbusy-dsh/dispatch'
