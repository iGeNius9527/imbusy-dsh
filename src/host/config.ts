/**
 * Schemastery-validated configuration schema for `imbusy-dsh`.
 * Follows DeepSeek Harness's zero-hardcoded-tunables & loud-validation principles.
 */
import Schema from '@deepseek-ai/schemastery'
import type {
  CollabViewId,
  CustomMissionInput,
  ImbusyConfig,
  LayoutStrategyId,
  MissionKind,
  ThemeSlug,
} from '../types.ts'
import { HARD_MAX_AGENTS, MIN_DEFAULT_AGENTS } from '../core/simulation.ts'

const COLLAB_VIEW_IDS: readonly CollabViewId[] = [
  'book',
  'observatory',
  'kanban',
  'jira',
  'workflow',
  'dock',
  'minimal',
]

const LAYOUT_IDS: readonly LayoutStrategyId[] = ['bsp', 'grid', 'spotlight']

const THEME_SLUGS: readonly ThemeSlug[] = [
  'dsh-auto',
  'tokyo-night',
  'light',
  'catppuccin',
  'latte',
  'vercel',
  'kanagawa',
  'gruvbox',
  'nord',
]

const MISSION_KINDS: readonly MissionKind[] = ['engineering', 'multimodal-studio']

export type CustomMissionConfigInput = Partial<CustomMissionInput> & {
  readonly id: string
  readonly sprintGoal: string
}

export type ImbusyConfigInput = Partial<Omit<ImbusyConfig, 'customMissions'>> & {
  readonly customMissions?: readonly CustomMissionConfigInput[]
}

export const CustomMissionSchema: Schema<CustomMissionConfigInput, CustomMissionInput> = Schema.object({
  id: Schema.string().required(),
  kind: Schema.union(MISSION_KINDS).default('engineering'),
  ticketPrefix: Schema.string().default('CST'),
  company: Schema.string().default('CustomStudio'),
  repoName: Schema.string().default('workspace'),
  branch: Schema.string().default('main'),
  sprintGoal: Schema.string().required(),
  milestones: Schema.array(Schema.string()).default(['Deliver verified mainline convergence']),
  artifacts: Schema.array(Schema.string()).default(['src/index.ts']),
}) as unknown as Schema<CustomMissionConfigInput, CustomMissionInput>

export const Config: Schema<ImbusyConfigInput, ImbusyConfig> = Schema.object({
  defaultScene: Schema.union(['simple', 'software', 'parallel', 'handoff', 'rush']).default('rush'),
  defaultMode: Schema.union(['explore', 'kanban']),
  defaultTeamSize: Schema.number().min(1).max(24).step(1),
  defaultAgents: Schema.number().min(MIN_DEFAULT_AGENTS).max(HARD_MAX_AGENTS).step(1).default(10),
  defaultBoard: Schema.union(COLLAB_VIEW_IDS).default('book'),
  defaultTheme: Schema.union(THEME_SLUGS).default('dsh-auto'),
  defaultMission: Schema.string().default('nebula-db'),
  defaultLayout: Schema.union(LAYOUT_IDS).default('bsp'),
  speedMultiplier: Schema.number().min(0.25).max(4).default(1),
  ecoMode: Schema.boolean().default(false),
  stealthMode: Schema.boolean().default(false),
  useWorkspaceRepo: Schema.boolean().default(false),
  allowedPersonas: Schema.array(Schema.string()).default([]),
  customMissions: Schema.array(CustomMissionSchema).default([]),
}) as unknown as Schema<ImbusyConfigInput, ImbusyConfig>

export const DEFAULT_IMBUSY_CONFIG: ImbusyConfig = {
  defaultAgents: 10,
  defaultBoard: 'book',
  defaultTheme: 'dsh-auto',
  defaultMission: 'nebula-db',
  defaultLayout: 'bsp',
  speedMultiplier: 1,
  ecoMode: false,
  stealthMode: false,
  useWorkspaceRepo: false,
  allowedPersonas: [],
  customMissions: [],
}
