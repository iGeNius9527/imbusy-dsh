/**
 * Interactive Keyboard/Mouse Shortcut Guide & 17 Multi-Modal Agent Showcase Modal (`?`).
 */
import type { ReactNode } from 'react'
import { adaptAccent, ALL_PERSONAS, modalityBadge, rgbCss, type ThemePalette } from '../../core/index.ts'
import type { TheaterAction } from '../controller.ts'
import type { ImbusyLocaleDict } from '../locales.ts'

export interface HelpCatalogModalProps {
  readonly open: boolean
  readonly theme: ThemePalette
  readonly copy: ImbusyLocaleDict
  readonly dispatch: (action: TheaterAction) => void
}

const SHORTCUTS: readonly (readonly [string, string])[] = [
  ['S / / / Cmd+K', 'Open 5-Tab Live-Preview Studio Switcher'],
  ['D', '1-Key Light ⇄ Dark Theme Polarity Toggle'],
  ['B / Shift+B', 'Cycle all 7 Pluggable Collaboration UIs'],
  ['G / W / I / F', 'Observatory (G) · Kanban (W) · Jira (I) · Workflow (F)'],
  ['T / Shift+T', 'Cycle 9 Dual-Polarity Color Themes'],
  ['M', 'Cycle 8 Startup & Multi-Modal Studio Epics'],
  ['L / V', 'Cycle Tiling Engine (Bento BSP → Swarm Grid → Spotlight)'],
  ['P / A', 'Cycle Focused Agent CLI (P) · Shuffle All Windows (A)'],
  ['+ / - / R', 'Add / Remove Agent Window · Reroll Random Swarm (R)'],
  ['Tab / Arrows / 1-9', 'Spatial & Sequential Window Focus Navigation'],
  ['Z / Double-Click', 'Zoom / Restore Single Agent Window'],
  ['[ / ] / Space', 'Adjust Stream Speed (0.25x–4x) · Pause (0.0% CPU)'],
  ['C', 'Toggle Stealth Daemon Telemetry Footer'],
]

export function HelpCatalogModal({ open, theme, copy, dispatch }: HelpCatalogModalProps): ReactNode {
  if (!open) return null

  return (
    <div
      className="imb-modal-backdrop"
      onClick={() => dispatch({ kind: 'close-modals' })}
      role="dialog"
      aria-modal="true"
      aria-label={copy.helpTitle}
    >
      <div className="imb-help-modal" onClick={(e) => e.stopPropagation()}>
        <div className="imb-switcher-head">
          <strong>❖ {copy.helpTitle}</strong>
          <button
            type="button"
            className="imb-modal-close"
            onClick={() => dispatch({ kind: 'close-modals' })}
          >
            ✕
          </button>
        </div>

        <div className="imb-help-grid">
          <div className="imb-help-col">
            <div className="imb-help-sec-title">KEYBOARD & MOUSE CONTROLS</div>
            <div className="imb-shortcut-list">
              {SHORTCUTS.map(([keys, desc]) => (
                <div key={keys} className="imb-shortcut-row">
                  <kbd>{keys}</kbd>
                  <span>{desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="imb-help-col">
            <div className="imb-help-sec-title">17 MULTI-MODAL AGENT PERSONAS (CLICK TO APPLY)</div>
            <div className="imb-persona-catalog">
              {ALL_PERSONAS.map((p, idx) => {
                const acc = adaptAccent(theme, p.accent)
                return (
                  <button
                    key={p.id}
                    type="button"
                    className="imb-catalog-card"
                    onClick={() => {
                      dispatch({ kind: 'set-focused-persona', personaIdx: idx })
                      dispatch({ kind: 'close-modals' })
                    }}
                  >
                    <div className="imb-catalog-head">
                      <span style={{ color: rgbCss(acc), fontWeight: 700 }}>
                        {p.glyph} {p.displayName}
                      </span>
                      <span className="imb-sw-tag">{modalityBadge(p.modality)}</span>
                    </div>
                    <div className="imb-catalog-sub">
                      <code>{p.cliCmd}</code> · {p.models[0]}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
