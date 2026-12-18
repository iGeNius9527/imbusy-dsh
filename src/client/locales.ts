/**
 * 8-Language Localization Dictionaries for `imbusy-dsh` (TVA · Temporal Loom) Client UI.
 */

export interface ImbusyLocaleDict {
  readonly panelLabel: string
  readonly headerButton: string
  readonly headerTooltip: string
  readonly guideTitle: string
  readonly guideDescription: string
  readonly openFullStudio: string
  readonly openDock: string
  readonly studioSwitcher: string
  readonly livePreviewBadge: string
  readonly tabViews: string
  readonly tabThemes: string
  readonly tabMissions: string
  readonly tabPersonas: string
  readonly tabLayout: string
  readonly switcherHint: string
  readonly polarityToggle: string
  readonly pause: string
  readonly resume: string
  readonly reroll: string
  readonly shufflePersonas: string
  readonly stealthMode: string
  readonly ecoMode: string
  readonly zoomAgent: string
  readonly unzoomAgent: string
  readonly fullscreen: string
  readonly exitFullscreen: string
  readonly helpTitle: string
  readonly zeroTokensBadge: string
  readonly launchTheater: string
  readonly pluginCardDesc: string
}

export type ImbusyLocaleKey = keyof ImbusyLocaleDict

export const zh: ImbusyLocaleDict = {
  panelLabel: '协作工作台',
  headerButton: '协作',
  headerTooltip: '在侧栏查看团队进展，按住 Shift 点击打开完整工作台',
  guideTitle: 'imbusy 协作工作台',
  guideDescription: '在探索地图和任务看板中跟进团队协作。所有活动均为本地模拟。',
  openFullStudio: '打开协作工作台',
  openDock: '停靠至时间线侧栏',
  studioSwitcher: 'TVA 时间织机控制台',
  livePreviewBadge: '零延迟时间线预览',
  tabViews: '时间线监视器',
  tabThemes: '深浅主题',
  tabMissions: '时间线分支',
  tabPersonas: '探员终端',
  tabLayout: '平铺与规模',
  switcherHint: '↑/↓ 悬停实时预览 · Space 应用不关闭 · Enter 确认收束 · Esc 回滚分支',
  polarityToggle: '切换日间/夜间极性 (D)',
  pause: '冻结时间线',
  resume: '恢复时间流',
  reroll: '重织分支',
  shufflePersonas: '混洗探员终端',
  stealthMode: '潜行遥测模式',
  ecoMode: '节能低帧模式',
  zoomAgent: '放大当前终端',
  unzoomAgent: '还原多窗网格',
  fullscreen: '沉浸全屏',
  exitFullscreen: '退出全屏',
  helpTitle: 'TVA 探员手册与 17 款多模态终端图鉴',
  zeroTokensBadge: '0 Token · 纯本地时间织机',
  launchTheater: '打开工作台',
  pluginCardDesc: '管理模拟团队、视图与演示速度。',
}

export const en: ImbusyLocaleDict = {
  panelLabel: 'imbusy',
  headerButton: 'imbusy',
  headerTooltip: 'Open the side panel. Shift-click for the full workspace.',
  guideTitle: 'imbusy workspace',
  guideDescription: 'Follow fictional teams on a map and task board. No model calls.',
  openFullStudio: 'Open workspace',
  openDock: 'Open Chronomonitor Dock',
  studioSwitcher: 'TVA Chronomonitor Switcher',
  livePreviewBadge: 'Non-Destructive Timeline Preview',
  tabViews: 'Chronomonitors',
  tabThemes: 'Themes',
  tabMissions: 'Timeline Branches',
  tabPersonas: 'Variant CLIs',
  tabLayout: 'Tiling & Scale',
  switcherHint: '↑/↓ Hover to Live-Preview · Space Apply · Enter Confirm · Esc Prune & Rollback',
  polarityToggle: 'Toggle Light / Dark Polarity (D)',
  pause: 'Freeze Timeline',
  resume: 'Resume Flow',
  reroll: 'Reweave Branches',
  shufflePersonas: 'Shuffle Variant CLIs',
  stealthMode: 'Stealth Telemetry',
  ecoMode: 'Eco Low-Power',
  zoomAgent: 'Zoom Focused Terminal',
  unzoomAgent: 'Restore Branch Split',
  fullscreen: 'Immersive Fullscreen',
  exitFullscreen: 'Exit Fullscreen',
  helpTitle: 'TVA Field Manual & 17 Multi-Modal Variant CLIs',
  zeroTokensBadge: '0 Tokens · Local Temporal Loom',
  launchTheater: 'Launch workspace',
  pluginCardDesc: 'Choose a scene and follow the simulated teams.',
}

export const ja: ImbusyLocaleDict = { ...en, panelLabel: 'チーム連携', guideTitle: 'imbusy · チーム連携' }
export const es: ImbusyLocaleDict = { ...en, panelLabel: 'Colaboración', guideTitle: 'imbusy · Colaboración' }
export const fr: ImbusyLocaleDict = {
  ...en,
  panelLabel: 'Collaboration',
  guideTitle: 'imbusy · Collaboration',
}
export const de: ImbusyLocaleDict = { ...en, panelLabel: 'Teamarbeit', guideTitle: 'imbusy · Teamarbeit' }
export const ru: ImbusyLocaleDict = {
  ...en,
  panelLabel: 'Работа команд',
  guideTitle: 'imbusy · Работа команд',
}
export const pt: ImbusyLocaleDict = { ...en, panelLabel: 'Colaboração', guideTitle: 'imbusy · Colaboração' }
