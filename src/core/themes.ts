/**
 * High-Definition Dual-Polarity Color Palettes + WCAG ~6:1 Contrast Adaptation.
 *
 * Includes all 8 signature `imbusy` palettes (6 Dark + 2 Light) plus `dsh-auto`
 * which dynamically follows DeepSeek Harness's live light/dark appearance!
 */
import type { PipelineStage, ThemeSlug } from '../types.ts'
import type { RgbColor } from './personas.ts'

export interface ThemePalette {
  readonly name: string
  readonly slug: Exclude<ThemeSlug, 'dsh-auto'>
  readonly isLight: boolean

  // Surfaces
  readonly bg: RgbColor
  readonly panelBg: RgbColor
  readonly headerBg: RgbColor
  readonly footerBg: RgbColor
  readonly composerBg: RgbColor
  readonly modalBg: RgbColor

  // Borders & dividers
  readonly borderMuted: RgbColor
  readonly borderFocus: RgbColor
  readonly borderPulse: RgbColor

  // Typography
  readonly fg: RgbColor
  readonly fgMuted: RgbColor
  readonly fgDim: RgbColor
  readonly fgBright: RgbColor

  // Accents & states
  readonly accentPrimary: RgbColor
  readonly accentSecondary: RgbColor
  readonly ok: RgbColor
  readonly warn: RgbColor
  readonly err: RgbColor

  // Diff tinting
  readonly diffAddBg: RgbColor
  readonly diffAddFg: RgbColor
  readonly diffDelBg: RgbColor
  readonly diffDelFg: RgbColor

  // Lexical syntax tokens
  readonly synKeyword: RgbColor
  readonly synType: RgbColor
  readonly synFn: RgbColor
  readonly synString: RgbColor
  readonly synNumber: RgbColor
  readonly synComment: RgbColor
  readonly synMacro: RgbColor
  readonly synOperator: RgbColor
}

export function rgbCss(c: RgbColor, alpha?: number): string {
  if (alpha !== undefined) {
    return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`
  }
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`
}

export function luminance(c: RgbColor): number {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

/**
 * Adapts a bright dark-mode brand accent so it remains vibrant on Dark themes
 * while shifting into a high-contrast (~6:1 WCAG) editorial ink of the exact same hue on Light themes.
 */
export function adaptAccent(theme: ThemePalette, c: RgbColor): RgbColor {
  if (!theme.isLight) return c
  const [rf, gf, bf] = c
  const lum = luminance(c)
  const targetMaxLum = 106
  if (lum <= targetMaxLum) return c
  const scale = targetMaxLum / Math.max(1, lum)
  const minC = Math.min(rf, gf, bf)
  const nr = Math.round(Math.max(0, Math.min(215, (rf - minC * 0.35) * scale * 1.06)))
  const ng = Math.round(Math.max(0, Math.min(175, (gf - minC * 0.35) * scale * 0.96)))
  const nb = Math.round(Math.max(0, Math.min(215, (bf - minC * 0.35) * scale * 1.04)))
  return [nr, ng, nb]
}

export function pillFgOn(bg: RgbColor): RgbColor {
  return luminance(bg) > 138 ? [16, 18, 26] : [252, 251, 248]
}

export function keyGateFg(theme: ThemePalette): RgbColor {
  return theme.isLight ? [176, 94, 6] : [252, 210, 88]
}

export function keyGatePillBg(theme: ThemePalette, isSprinting: boolean): RgbColor {
  if (isSprinting) {
    return theme.isLight ? [16, 146, 96] : [110, 244, 188]
  }
  return theme.isLight ? [234, 158, 24] : [250, 204, 78]
}

export function syncFg(theme: ThemePalette): RgbColor {
  return theme.isLight ? [12, 134, 96] : [86, 236, 182]
}

export function waitFg(theme: ThemePalette): RgbColor {
  return theme.isLight ? [168, 102, 18] : [224, 174, 82]
}

export function stageColorThemed(stage: PipelineStage, theme: ThemePalette): RgbColor {
  const raw: RgbColor =
    stage === 0
      ? [192, 132, 252]
      : stage === 1
        ? [251, 191, 36]
        : stage === 2
          ? [56, 189, 248]
          : stage === 3
            ? [244, 114, 182]
            : [52, 211, 153]
  return adaptAccent(theme, raw)
}

export const TOKYO_NIGHT: ThemePalette = {
  name: 'Tokyo Night',
  slug: 'tokyo-night',
  isLight: false,
  bg: [15, 17, 26],
  panelBg: [21, 24, 37],
  headerBg: [25, 29, 45],
  footerBg: [20, 23, 36],
  composerBg: [31, 35, 53],
  modalBg: [24, 28, 43],
  borderMuted: [54, 62, 92],
  borderFocus: [122, 162, 247],
  borderPulse: [125, 207, 255],
  fg: [198, 208, 248],
  fgMuted: [134, 146, 188],
  fgDim: [88, 98, 140],
  fgBright: [236, 241, 255],
  accentPrimary: [122, 162, 247],
  accentSecondary: [187, 154, 247],
  ok: [158, 206, 106],
  warn: [224, 175, 104],
  err: [247, 118, 142],
  diffAddBg: [22, 48, 39],
  diffAddFg: [146, 224, 169],
  diffDelBg: [52, 26, 36],
  diffDelFg: [247, 138, 158],
  synKeyword: [187, 154, 247],
  synType: [42, 195, 222],
  synFn: [122, 162, 247],
  synString: [158, 206, 106],
  synNumber: [255, 158, 100],
  synComment: [96, 108, 154],
  synMacro: [125, 207, 255],
  synOperator: [137, 221, 255],
}

export const DAYLIGHT_PAPER: ThemePalette = {
  name: 'Daylight Paper',
  slug: 'light',
  isLight: true,
  bg: [244, 241, 234],
  panelBg: [252, 251, 247],
  headerBg: [236, 232, 223],
  footerBg: [236, 232, 223],
  composerBg: [240, 237, 229],
  modalBg: [250, 248, 243],
  borderMuted: [198, 193, 181],
  borderFocus: [28, 96, 198],
  borderPulse: [14, 142, 106],
  fg: [36, 41, 49],
  fgMuted: [90, 98, 112],
  fgDim: [134, 140, 152],
  fgBright: [14, 18, 24],
  accentPrimary: [24, 94, 196],
  accentSecondary: [118, 54, 186],
  ok: [18, 128, 72],
  warn: [178, 96, 10],
  err: [194, 36, 54],
  diffAddBg: [220, 244, 228],
  diffAddFg: [14, 102, 52],
  diffDelBg: [251, 226, 230],
  diffDelFg: [166, 26, 46],
  synKeyword: [138, 40, 176],
  synType: [10, 118, 146],
  synFn: [22, 90, 192],
  synString: [20, 118, 60],
  synNumber: [182, 82, 12],
  synComment: [132, 138, 150],
  synMacro: [14, 114, 168],
  synOperator: [66, 76, 92],
}

export const CATPPUCCIN_MOCHA: ThemePalette = {
  name: 'Catppuccin Mocha',
  slug: 'catppuccin',
  isLight: false,
  bg: [24, 24, 37],
  panelBg: [30, 30, 46],
  headerBg: [36, 39, 58],
  footerBg: [32, 34, 50],
  composerBg: [42, 43, 62],
  modalBg: [34, 35, 52],
  borderMuted: [69, 71, 90],
  borderFocus: [137, 180, 250],
  borderPulse: [148, 226, 213],
  fg: [205, 214, 244],
  fgMuted: [147, 153, 178],
  fgDim: [108, 112, 134],
  fgBright: [242, 245, 255],
  accentPrimary: [203, 166, 247],
  accentSecondary: [137, 220, 235],
  ok: [166, 227, 161],
  warn: [249, 226, 175],
  err: [243, 139, 168],
  diffAddBg: [27, 48, 39],
  diffAddFg: [166, 227, 161],
  diffDelBg: [54, 29, 41],
  diffDelFg: [243, 139, 168],
  synKeyword: [203, 166, 247],
  synType: [249, 226, 175],
  synFn: [137, 180, 250],
  synString: [166, 227, 161],
  synNumber: [250, 179, 135],
  synComment: [116, 122, 148],
  synMacro: [148, 226, 213],
  synOperator: [137, 220, 235],
}

export const CATPPUCCIN_LATTE: ThemePalette = {
  name: 'Catppuccin Latte',
  slug: 'latte',
  isLight: true,
  bg: [230, 233, 239],
  panelBg: [242, 244, 248],
  headerBg: [222, 226, 234],
  footerBg: [222, 226, 234],
  composerBg: [228, 231, 239],
  modalBg: [246, 248, 252],
  borderMuted: [188, 192, 204],
  borderFocus: [30, 102, 245],
  borderPulse: [23, 146, 153],
  fg: [76, 79, 105],
  fgMuted: [108, 111, 133],
  fgDim: [140, 143, 161],
  fgBright: [30, 32, 48],
  accentPrimary: [30, 102, 245],
  accentSecondary: [136, 57, 239],
  ok: [64, 160, 43],
  warn: [223, 142, 29],
  err: [210, 15, 57],
  diffAddBg: [215, 238, 218],
  diffAddFg: [34, 118, 42],
  diffDelBg: [245, 218, 226],
  diffDelFg: [176, 22, 54],
  synKeyword: [136, 57, 239],
  synType: [23, 146, 153],
  synFn: [30, 102, 245],
  synString: [64, 160, 43],
  synNumber: [254, 100, 11],
  synComment: [140, 143, 161],
  synMacro: [4, 165, 229],
  synOperator: [92, 95, 119],
}

export const VERCEL_MONO: ThemePalette = {
  name: 'Vercel Geist',
  slug: 'vercel',
  isLight: false,
  bg: [10, 10, 12],
  panelBg: [16, 16, 20],
  headerBg: [22, 22, 27],
  footerBg: [18, 18, 23],
  composerBg: [28, 28, 35],
  modalBg: [20, 20, 26],
  borderMuted: [52, 52, 62],
  borderFocus: [237, 237, 237],
  borderPulse: [0, 196, 255],
  fg: [228, 228, 234],
  fgMuted: [146, 146, 158],
  fgDim: [98, 98, 110],
  fgBright: [255, 255, 255],
  accentPrimary: [0, 168, 255],
  accentSecondary: [191, 122, 240],
  ok: [70, 212, 131],
  warn: [245, 166, 35],
  err: [255, 92, 92],
  diffAddBg: [14, 42, 27],
  diffAddFg: [88, 228, 145],
  diffDelBg: [48, 18, 24],
  diffDelFg: [255, 115, 125],
  synKeyword: [255, 107, 158],
  synType: [82, 188, 255],
  synFn: [196, 138, 255],
  synString: [88, 228, 145],
  synNumber: [245, 176, 65],
  synComment: [110, 110, 124],
  synMacro: [0, 212, 255],
  synOperator: [178, 178, 192],
}

export const KANAGAWA_WAVE: ThemePalette = {
  name: 'Kanagawa Wave',
  slug: 'kanagawa',
  isLight: false,
  bg: [22, 22, 29],
  panelBg: [31, 31, 40],
  headerBg: [38, 38, 50],
  footerBg: [34, 34, 45],
  composerBg: [42, 42, 55],
  modalBg: [36, 36, 48],
  borderMuted: [68, 68, 88],
  borderFocus: [126, 156, 216],
  borderPulse: [122, 168, 159],
  fg: [220, 215, 186],
  fgMuted: [156, 152, 132],
  fgDim: [114, 113, 105],
  fgBright: [242, 238, 216],
  accentPrimary: [126, 156, 216],
  accentSecondary: [149, 127, 184],
  ok: [152, 187, 108],
  warn: [230, 195, 132],
  err: [228, 104, 118],
  diffAddBg: [31, 46, 36],
  diffAddFg: [152, 187, 108],
  diffDelBg: [56, 30, 35],
  diffDelFg: [228, 104, 118],
  synKeyword: [149, 127, 184],
  synType: [122, 168, 159],
  synFn: [126, 156, 216],
  synString: [152, 187, 108],
  synNumber: [210, 126, 153],
  synComment: [114, 113, 105],
  synMacro: [255, 160, 102],
  synOperator: [163, 212, 213],
}

export const GRUVBOX_DARK: ThemePalette = {
  name: 'Gruvbox Dark',
  slug: 'gruvbox',
  isLight: false,
  bg: [29, 32, 33],
  panelBg: [40, 40, 40],
  headerBg: [50, 48, 47],
  footerBg: [44, 42, 41],
  composerBg: [56, 52, 50],
  modalBg: [46, 44, 43],
  borderMuted: [80, 73, 69],
  borderFocus: [250, 189, 47],
  borderPulse: [142, 192, 124],
  fg: [235, 219, 178],
  fgMuted: [168, 153, 132],
  fgDim: [124, 111, 100],
  fgBright: [251, 241, 199],
  accentPrimary: [254, 128, 25],
  accentSecondary: [131, 165, 152],
  ok: [184, 187, 38],
  warn: [250, 189, 47],
  err: [251, 73, 52],
  diffAddBg: [38, 52, 33],
  diffAddFg: [184, 187, 38],
  diffDelBg: [62, 33, 31],
  diffDelFg: [251, 73, 52],
  synKeyword: [251, 73, 52],
  synType: [250, 189, 47],
  synFn: [184, 187, 38],
  synString: [184, 187, 38],
  synNumber: [211, 134, 155],
  synComment: [146, 131, 116],
  synMacro: [142, 192, 124],
  synOperator: [254, 128, 25],
}

export const NORDIC: ThemePalette = {
  name: 'Nordic',
  slug: 'nord',
  isLight: false,
  bg: [36, 41, 51],
  panelBg: [46, 52, 64],
  headerBg: [59, 66, 82],
  footerBg: [51, 58, 72],
  composerBg: [67, 76, 94],
  modalBg: [53, 60, 74],
  borderMuted: [76, 86, 106],
  borderFocus: [136, 192, 208],
  borderPulse: [143, 188, 187],
  fg: [216, 222, 233],
  fgMuted: [156, 166, 186],
  fgDim: [108, 119, 143],
  fgBright: [236, 239, 244],
  accentPrimary: [136, 192, 208],
  accentSecondary: [129, 161, 193],
  ok: [163, 190, 140],
  warn: [235, 203, 139],
  err: [191, 97, 106],
  diffAddBg: [41, 58, 52],
  diffAddFg: [163, 190, 140],
  diffDelBg: [66, 44, 51],
  diffDelFg: [216, 122, 131],
  synKeyword: [129, 161, 193],
  synType: [143, 188, 187],
  synFn: [136, 192, 208],
  synString: [163, 190, 140],
  synNumber: [180, 142, 173],
  synComment: [116, 128, 154],
  synMacro: [208, 135, 112],
  synOperator: [129, 161, 193],
}

export const ALL_CONCRETE_THEMES: readonly ThemePalette[] = [
  TOKYO_NIGHT,
  DAYLIGHT_PAPER,
  CATPPUCCIN_MOCHA,
  CATPPUCCIN_LATTE,
  VERCEL_MONO,
  KANAGAWA_WAVE,
  GRUVBOX_DARK,
  NORDIC,
]

export function resolveThemePalette(
  slug: ThemeSlug,
  hostColorScheme: 'light' | 'dark' = 'dark',
): ThemePalette {
  if (slug === 'dsh-auto') {
    return hostColorScheme === 'light' ? DAYLIGHT_PAPER : TOKYO_NIGHT
  }
  return ALL_CONCRETE_THEMES.find((t) => t.slug === slug) ?? TOKYO_NIGHT
}

export function themeCssVariables(theme: ThemePalette): Record<string, string> {
  const kFg = keyGateFg(theme)
  const sFg = syncFg(theme)
  const wFg = waitFg(theme)
  return {
    '--imb-bg': rgbCss(theme.bg),
    '--imb-panel-bg': rgbCss(theme.panelBg),
    '--imb-panel-glass': rgbCss(theme.panelBg, theme.isLight ? 0.88 : 0.84),
    '--imb-header-bg': rgbCss(theme.headerBg, theme.isLight ? 0.92 : 0.88),
    '--imb-footer-bg': rgbCss(theme.footerBg, theme.isLight ? 0.94 : 0.92),
    '--imb-composer-bg': rgbCss(theme.composerBg),
    '--imb-modal-bg': rgbCss(theme.modalBg, theme.isLight ? 0.96 : 0.94),
    '--imb-border-muted': rgbCss(theme.borderMuted, theme.isLight ? 0.55 : 0.45),
    '--imb-border-focus': rgbCss(theme.borderFocus),
    '--imb-border-pulse': rgbCss(theme.borderPulse),
    '--imb-fg': rgbCss(theme.fg),
    '--imb-fg-muted': rgbCss(theme.fgMuted),
    '--imb-fg-dim': rgbCss(theme.fgDim),
    '--imb-fg-bright': rgbCss(theme.fgBright),
    '--imb-accent': rgbCss(theme.accentPrimary),
    '--imb-accent-soft': rgbCss(theme.accentPrimary, theme.isLight ? 0.14 : 0.18),
    '--imb-accent-sec': rgbCss(theme.accentSecondary),
    '--imb-ok': rgbCss(theme.ok),
    '--imb-ok-soft': rgbCss(theme.ok, theme.isLight ? 0.14 : 0.18),
    '--imb-warn': rgbCss(theme.warn),
    '--imb-warn-soft': rgbCss(theme.warn, theme.isLight ? 0.14 : 0.18),
    '--imb-err': rgbCss(theme.err),
    '--imb-err-soft': rgbCss(theme.err, theme.isLight ? 0.14 : 0.18),
    '--imb-key-gate': rgbCss(kFg),
    '--imb-key-gate-soft': rgbCss(kFg, theme.isLight ? 0.15 : 0.2),
    '--imb-sync': rgbCss(sFg),
    '--imb-sync-soft': rgbCss(sFg, theme.isLight ? 0.14 : 0.18),
    '--imb-wait': rgbCss(wFg),
    '--imb-diff-add-bg': rgbCss(theme.diffAddBg),
    '--imb-diff-add-fg': rgbCss(theme.diffAddFg),
    '--imb-diff-del-bg': rgbCss(theme.diffDelBg),
    '--imb-diff-del-fg': rgbCss(theme.diffDelFg),
    '--imb-syn-kw': rgbCss(theme.synKeyword),
    '--imb-syn-ty': rgbCss(theme.synType),
    '--imb-syn-fn': rgbCss(theme.synFn),
    '--imb-syn-str': rgbCss(theme.synString),
    '--imb-syn-num': rgbCss(theme.synNumber),
    '--imb-syn-cmt': rgbCss(theme.synComment),
    '--imb-syn-mac': rgbCss(theme.synMacro),
    '--imb-syn-op': rgbCss(theme.synOperator),
  }
}
