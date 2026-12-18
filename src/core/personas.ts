/**
 * Authentic Multi-Modal Agent Persona Catalog (13 Coding Agent CLIs including DeepSeek Harness + 4 Creative Studio Agents).
 */
import type { AgentModality } from '../types.ts'

export type RgbColor = readonly [number, number, number]

export type ToolChromeStyle =
  | 'dsh-cordis'
  | 'codex-bullet'
  | 'kimi-bolt'
  | 'minimax-step'
  | 'pi-minimal'
  | 'opencode-bar'
  | 'claude-record'
  | 'gemini-card'
  | 'qwen-bracket'
  | 'crush-charm'
  | 'aider-diff'
  | 'goose-mcp'
  | 'amp-oracle'

export type FooterChromeStyle =
  | 'dsh-composer'
  | 'codex-composer'
  | 'kimi-acp'
  | 'minimax-plan'
  | 'pi-tree'
  | 'opencode-meter'
  | 'claude-accept'
  | 'gemini-status'
  | 'qwen-sandbox'
  | 'crush-pills'
  | 'aider-git'
  | 'goose-prompt'
  | 'amp-thread'

export type ToolKind = 'read' | 'search' | 'edit' | 'write' | 'bash' | 'mcp'

export interface PersonaSpec {
  readonly id: string
  readonly cliCmd: string
  readonly displayName: string
  readonly shortBadge: string
  readonly modality: AgentModality
  readonly glyph: string
  readonly vendor: string
  readonly accent: RgbColor
  readonly secondary: RgbColor
  readonly models: readonly string[]
  readonly promptPrefix: string
  readonly assistantPrefix: string
  readonly thinkingVerbs: readonly string[]
  readonly spinnerFrames: readonly string[]
  readonly leftRail: string
  readonly toolStyle: ToolChromeStyle
  readonly footerStyle: FooterChromeStyle
  readonly tagline: string
}

export const ALL_PERSONAS: readonly PersonaSpec[] = [
  // 0. DeepSeek Harness (`dsh` — Native Host Tribute!)
  {
    id: 'dsh',
    cliCmd: 'dsh',
    displayName: 'DeepSeek Harness',
    shortBadge: 'dsh',
    modality: 'code',
    glyph: '🐳',
    vendor: 'DeepSeek',
    accent: [77, 107, 254],
    secondary: [56, 189, 248],
    models: ['deepseek-v4.1-pro', 'deepseek-r2-reasoner', 'deepseek-v4.1-flash'],
    promptPrefix: 'dsh› ',
    assistantPrefix: '◆ ',
    thinkingVerbs: ['Deep reasoning', 'Assembling Cordis fibers', 'Executing PTC workflow', 'Verifying invariants'],
    spinnerFrames: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧'],
    leftRail: '▎ ',
    toolStyle: 'dsh-cordis',
    footerStyle: 'dsh-composer',
    tagline: 'Cordis micro-kernel harness · PTC mode · Slots GUI',
  },
  // 1. OpenAI Codex CLI (`codex`)
  {
    id: 'codex',
    cliCmd: 'codex',
    displayName: 'OpenAI Codex',
    shortBadge: 'codex',
    modality: 'code',
    glyph: '>_',
    vendor: 'OpenAI',
    accent: [52, 211, 153],
    secondary: [16, 185, 129],
    models: ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6-luna'],
    promptPrefix: '› ',
    assistantPrefix: '• ',
    thinkingVerbs: ['Reasoning', 'Analyzing invariants', 'Inspecting call-graph', 'Planning patch'],
    spinnerFrames: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
    leftRail: '',
    toolStyle: 'codex-bullet',
    footerStyle: 'codex-composer',
    tagline: 'Borderless dark composer · full-auto sandbox',
  },
  // 2. Kimi Code CLI (`kimi` — Moonshot AI)
  {
    id: 'kimi',
    cliCmd: 'kimi',
    displayName: 'Kimi Code',
    shortBadge: 'kimi',
    modality: 'code',
    glyph: '☾',
    vendor: 'Moonshot AI',
    accent: [56, 189, 248],
    secondary: [125, 211, 252],
    models: ['k3.1-pro', 'k3.1-pro-highspeed'],
    promptPrefix: '❯ ',
    assistantPrefix: '● ',
    thinkingVerbs: ['Thinking', 'Deep reasoning', 'Tracing references', 'Checking edge cases'],
    spinnerFrames: ['◐', '◓', '◑', '◒'],
    leftRail: '',
    toolStyle: 'kimi-bolt',
    footerStyle: 'kimi-acp',
    tagline: '1M long-context reasoning · ACP mode rail',
  },
  // 3. MiniMax Code CLI (`mcode`)
  {
    id: 'minimax',
    cliCmd: 'mcode',
    displayName: 'MiniMax Code',
    shortBadge: 'mcode',
    modality: 'code',
    glyph: '◆',
    vendor: 'MiniMax',
    accent: [251, 146, 60],
    secondary: [244, 114, 182],
    models: ['MiniMax-M4', 'MiniMax-M4-Highspeed'],
    promptPrefix: 'mcode› ',
    assistantPrefix: '▸ ',
    thinkingVerbs: ['Thinking', '1M long-ctx scan', 'Step synthesis', 'Verifying types'],
    spinnerFrames: ['▖', '▘', '▝', '▗'],
    leftRail: '',
    toolStyle: 'minimax-step',
    footerStyle: 'minimax-plan',
    tagline: '2.74T MoE · 1M context · step planner',
  },
  // 4. Pi Coding Agent (`pi`)
  {
    id: 'pi',
    cliCmd: 'pi',
    displayName: 'pi',
    shortBadge: 'pi',
    modality: 'code',
    glyph: 'π',
    vendor: 'pi.dev',
    accent: [163, 230, 53],
    secondary: [132, 204, 22],
    models: ['claude-sonnet-5-5', 'gpt-6.2-sol', 'gemini-4-neon'],
    promptPrefix: '> ',
    assistantPrefix: '',
    thinkingVerbs: ['thinking', 'evaluating', 'checking'],
    spinnerFrames: ['.  ', '.. ', '...', ' ..'],
    leftRail: '',
    toolStyle: 'pi-minimal',
    footerStyle: 'pi-tree',
    tagline: 'Radical minimalism · branching tree session',
  },
  // 5. OpenCode TUI (`opencode`)
  {
    id: 'opencode',
    cliCmd: 'opencode',
    displayName: 'OpenCode',
    shortBadge: 'opencode',
    modality: 'code',
    glyph: '▣',
    vendor: 'SST',
    accent: [96, 165, 250],
    secondary: [192, 132, 252],
    models: ['anthropic/claude-sonnet-5-5', 'openai/gpt-6.2-sol', 'deepseek/deepseek-v4-pro'],
    promptPrefix: '> ',
    assistantPrefix: '',
    thinkingVerbs: ['planning workspace', 'checking LSP diagnostics', 'preparing patch'],
    spinnerFrames: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧'],
    leftRail: '┃ ',
    toolStyle: 'opencode-bar',
    footerStyle: 'opencode-meter',
    tagline: 'PLAN / BUILD rail · live LSP & context meter',
  },
  // 6. Claude Code (`claude` — Anthropic)
  {
    id: 'claude',
    cliCmd: 'claude',
    displayName: 'Claude Code',
    shortBadge: 'claude',
    modality: 'code',
    glyph: '✻',
    vendor: 'Anthropic',
    accent: [217, 119, 87],
    secondary: [242, 166, 121],
    models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-fable-5-2'],
    promptPrefix: '❯ ',
    assistantPrefix: '⏺ ',
    thinkingVerbs: ['Thinking', 'Clauding', 'Synthesizing', 'Architecting', 'Refactoring'],
    spinnerFrames: ['✢', '✻', '✶', '✽', '✶', '✻'],
    leftRail: '',
    toolStyle: 'claude-record',
    footerStyle: 'claude-accept',
    tagline: 'Terracotta welcome frame · ⏵⏵ accept edits on',
  },
  // 7. Gemini CLI (`gemini` — Google)
  {
    id: 'gemini',
    cliCmd: 'gemini',
    displayName: 'Gemini CLI',
    shortBadge: 'gemini',
    modality: 'code',
    glyph: '✦',
    vendor: 'Google',
    accent: [129, 140, 248],
    secondary: [192, 132, 252],
    models: ['gemini-4-carbon', 'gemini-4-neon', 'gemini-3.8-flash'],
    promptPrefix: '> ',
    assistantPrefix: '✦ ',
    thinkingVerbs: ['Thinking', 'Grounding 1M context', 'Indexing workspace'],
    spinnerFrames: ['✧', '✦', '✶', '✦'],
    leftRail: '',
    toolStyle: 'gemini-card',
    footerStyle: 'gemini-status',
    tagline: '1M grounded workspace context · MCP cards',
  },
  // 8. Qwen Code (`qwen`)
  {
    id: 'qwen',
    cliCmd: 'qwen',
    displayName: 'Qwen Code',
    shortBadge: 'qwen',
    modality: 'code',
    glyph: '◈',
    vendor: 'Qwen',
    accent: [167, 139, 250],
    secondary: [139, 92, 246],
    models: ['qwen3-coder-next', 'qwen4-max'],
    promptPrefix: '> ',
    assistantPrefix: '◈ ',
    thinkingVerbs: ['Thinking', 'Sandbox verify', 'Analyzing AST'],
    spinnerFrames: ['⠋', '⠙', '⠸', '⠴', '⠦', '⠇'],
    leftRail: '',
    toolStyle: 'qwen-bracket',
    footerStyle: 'qwen-sandbox',
    tagline: 'AST-aware polyglot coder · landlock sandbox',
  },
  // 9. Crush (`crush` — Charmbracelet)
  {
    id: 'crush',
    cliCmd: 'crush',
    displayName: 'CRUSH',
    shortBadge: 'crush',
    modality: 'code',
    glyph: '♥',
    vendor: 'Charm',
    accent: [244, 114, 182],
    secondary: [192, 132, 252],
    models: ['claude-opus-5-5', 'gpt-6.2-astra', 'deepseek-v4.1-flash'],
    promptPrefix: '> ',
    assistantPrefix: '',
    thinkingVerbs: ['daydreaming', 'consulting LSP', 'crafting patch'],
    spinnerFrames: ['∙∙∙', '●∙∙', '∙●∙', '∙∙●'],
    leftRail: '│ ',
    toolStyle: 'crush-charm',
    footerStyle: 'crush-pills',
    tagline: '╱╱╱╱ Charm diagonal neon ribbon · LSP sync',
  },
  // 10. Aider (`aider`)
  {
    id: 'aider',
    cliCmd: 'aider',
    displayName: 'aider',
    shortBadge: 'aider',
    modality: 'code',
    glyph: '⊕',
    vendor: 'aider.chat',
    accent: [45, 212, 191],
    secondary: [20, 184, 166],
    models: ['claude-opus-5-5 + deepseek-v4.1-flash', 'gpt-6.2-sol + claude-sonnet-5-5'],
    promptPrefix: 'architect> ',
    assistantPrefix: '',
    thinkingVerbs: ['Architect planning', 'Scanning repo-map', 'Drafting SEARCH/REPLACE'],
    spinnerFrames: ['|', '/', '-', '\\'],
    leftRail: '',
    toolStyle: 'aider-diff',
    footerStyle: 'aider-git',
    tagline: 'Architect + Editor dual-model REPL · repo-map',
  },
  // 11. Goose (`goose` — Block)
  {
    id: 'goose',
    cliCmd: 'goose',
    displayName: 'goose',
    shortBadge: 'goose',
    modality: 'code',
    glyph: '⟁',
    vendor: 'Block',
    accent: [56, 217, 169],
    secondary: [250, 204, 21],
    models: ['claude-sonnet-5-5', 'gpt-6.2-sol'],
    promptPrefix: '( O)> ',
    assistantPrefix: '',
    thinkingVerbs: ['planning', 'calling MCP', 'verifying'],
    spinnerFrames: ['◐', '◓', '◑', '◒'],
    leftRail: '',
    toolStyle: 'goose-mcp',
    footerStyle: 'goose-prompt',
    tagline: 'Autonomous MCP tool runner · ( O)> prompt',
  },
  // 12. Amp (`amp` — Sourcegraph)
  {
    id: 'amp',
    cliCmd: 'amp',
    displayName: 'amp',
    shortBadge: 'amp',
    modality: 'code',
    glyph: '↯',
    vendor: 'Sourcegraph',
    accent: [250, 204, 21],
    secondary: [251, 146, 60],
    models: ['claude-opus-5-5', 'claude-fable-5-2'],
    promptPrefix: 'amp› ',
    assistantPrefix: '✓ ',
    thinkingVerbs: ['@oracle analyzing', 'searching code-graph', 'running subagent'],
    spinnerFrames: ['⠋', '⠹', '⠼', '⠦', '⠇'],
    leftRail: '',
    toolStyle: 'amp-oracle',
    footerStyle: 'amp-thread',
    tagline: 'Code-graph intelligence · @oracle subagents',
  },
  // ─── Multi-Modal Creative Studio Agent Personas (`text`, `image`, `video`, `audio`) ───
  // 13. Scribe Narrative & Research (`scribe`)
  {
    id: 'scribe',
    cliCmd: 'scribe',
    displayName: 'Scribe Text',
    shortBadge: 'scribe',
    modality: 'text',
    glyph: '¶',
    vendor: 'EditorialAI',
    accent: [234, 179, 8],
    secondary: [251, 146, 60],
    models: ['claude-opus-5-5-prose', 'gpt-6.2-editorial'],
    promptPrefix: 'scribe› ',
    assistantPrefix: '¶ ',
    thinkingVerbs: ['Structuring narrative arc', 'Pacing beat markers', 'Refining voice & cadence'],
    spinnerFrames: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴'],
    leftRail: '▎ ',
    toolStyle: 'claude-record',
    footerStyle: 'kimi-acp',
    tagline: 'Editorial screenplay, beat sheets & positioning copy',
  },
  // 14. FluxLab Diffusion & LookDev (`fluxlab`)
  {
    id: 'fluxlab',
    cliCmd: 'fluxlab',
    displayName: 'FluxLab Image',
    shortBadge: 'flux',
    modality: 'image',
    glyph: '◩',
    vendor: 'BlackForest/Google',
    accent: [236, 72, 153],
    secondary: [168, 85, 247],
    models: ['flux-2-pro-ultra', 'imagen-4-studio'],
    promptPrefix: 'flux› ',
    assistantPrefix: '◩ ',
    thinkingVerbs: ['Sampling flow-matching latents', 'Decoding VAE 16-bit tiles', 'Conditioning ControlNet depth'],
    spinnerFrames: ['▖', '▘', '▝', '▗'],
    leftRail: '',
    toolStyle: 'gemini-card',
    footerStyle: 'gemini-status',
    tagline: 'HD latent diffusion keyframes & RGBA16F lookdev',
  },
  // 15. KinoCut Motion & Shot Synthesis (`kinocut`)
  {
    id: 'kinocut',
    cliCmd: 'kinocut',
    displayName: 'KinoCut Video',
    shortBadge: 'kino',
    modality: 'video',
    glyph: '▶',
    vendor: 'Veo/Sora Studio',
    accent: [56, 189, 248],
    secondary: [99, 102, 241],
    models: ['veo-3.5-cinema', 'sora-2-director'],
    promptPrefix: 'kino› ',
    assistantPrefix: '▶ ',
    thinkingVerbs: ['Solving 3D camera trajectory', 'Temporal optical-flow lock', 'Encoding 24fps ProRes strip'],
    spinnerFrames: ['◐', '◓', '◑', '◒'],
    leftRail: '┃ ',
    toolStyle: 'opencode-bar',
    footerStyle: 'opencode-meter',
    tagline: 'Anamorphic 24/60fps motion synthesis & optical lock',
  },
  // 16. StemForge Spatial Audio & Voiceover (`stemforge`)
  {
    id: 'stemforge',
    cliCmd: 'stemforge',
    displayName: 'StemForge Audio',
    shortBadge: 'stem',
    modality: 'audio',
    glyph: '♫',
    vendor: 'Lyria/Eleven',
    accent: [34, 197, 94],
    secondary: [45, 212, 191],
    models: ['lyria-2-master', 'eleven-v3-studio'],
    promptPrefix: 'stem› ',
    assistantPrefix: '♫ ',
    thinkingVerbs: ['Aligning harmonic stems', 'Synthesizing 48kHz waveform', 'Mastering -14 LUFS loudness'],
    spinnerFrames: ['▁', '▃', '▅', '▇', '▅', '▃'],
    leftRail: '',
    toolStyle: 'crush-charm',
    footerStyle: 'crush-pills',
    tagline: '48kHz spatial stems, voiceover & -14 LUFS master',
  },
]

export const CODE_PERSONA_COUNT = 13
export const CODE_PERSONAS: readonly PersonaSpec[] = ALL_PERSONAS.slice(0, CODE_PERSONA_COUNT)
export const MULTIMODAL_PERSONAS: readonly PersonaSpec[] = ALL_PERSONAS.slice(CODE_PERSONA_COUNT)

export function findPersonaIndex(query: string): number | undefined {
  const q = query.trim().toLowerCase()
  if (!q) return undefined
  const idx = ALL_PERSONAS.findIndex(
    (p) =>
      p.id.toLowerCase() === q
      || p.cliCmd.toLowerCase() === q
      || p.shortBadge.toLowerCase() === q
      || p.displayName.toLowerCase() === q,
  )
  return idx >= 0 ? idx : undefined
}

export function defaultPersonaForModality(modality: AgentModality, fallbackSeed: number): number {
  switch (modality) {
    case 'code':
      return fallbackSeed % CODE_PERSONA_COUNT
    case 'text':
      return 13
    case 'image':
      return 14
    case 'video':
      return 15
    case 'audio':
      return 16
  }
}
