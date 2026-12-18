/**
 * Bottom Telemetry & Tactile Shortcut Dock (`FooterRibbon`).
 * Pairs live Key-Gate causal status (or transient switch toast) with one-click quick chips,
 * or transforms into an indistinguishable daemon telemetry bar in Stealth Mode (`c`).
 */
import type { ReactNode } from 'react'
import { keyGateFg, pillFgOn, rgbCss, syncFg, type ThemePalette } from '../../core/index.ts'
import type { ImbusyTheaterSnapshot, TheaterAction } from '../controller.ts'

export interface FooterRibbonProps {
  readonly state: ImbusyTheaterSnapshot
  readonly theme: ThemePalette
  readonly compactDockMode?: boolean
  readonly dispatch: (action: TheaterAction) => void
}

export function FooterRibbon({
  state,
  theme,
  compactDockMode = false,
  dispatch,
}: FooterRibbonProps): ReactNode {
  const { collab, toast } = state
  const gold = keyGateFg(theme)
  const syncCol = syncFg(theme)
  const firstPacket = collab.inFlight[0]

  return (
    <footer className="imb-footer-ribbon">
      <div className="imb-footer-left">
        {toast ? (
          <>
            <span
              className="imb-footer-badge"
              style={{
                background: rgbCss(theme.accentPrimary),
                color: rgbCss(pillFgOn(theme.accentPrimary)),
              }}
            >
              ◈ {toast.category}
            </span>
            <strong className="imb-footer-headline">{toast.value}</strong>
          </>
        ) : firstPacket ? (
          <>
            <span
              className="imb-footer-badge"
              style={{ background: rgbCss(syncCol), color: rgbCss(pillFgOn(syncCol)) }}
            >
              ↯ {firstPacket.gateLabel} FAN-OUT
            </span>
            <strong className="imb-footer-headline">
              #{String(firstPacket.fromSlot).padStart(2, '0')} {firstPacket.fromHandle} ══✦══▶ waking{' '}
              {collab.inFlight.length} downstream ({firstPacket.artifact})
            </strong>
          </>
        ) : (
          <>
            <span
              className="imb-footer-badge"
              style={{ background: rgbCss(gold), color: rgbCss(pillFgOn(gold)) }}
            >
              ★ TVA
            </span>
            <strong className="imb-footer-headline">{collab.headline}</strong>
          </>
        )}
      </div>

      {state.stealth ? (
        <div className="imb-footer-stealth">
          <span>tva-loom:</span>
          <span style={{ color: rgbCss(theme.ok) }}>sacred-timeline</span>
          <span>│ ui: {state.board}</span>
          <span>│ commits: {collab.commitsLanded}</span>
          <span>│ tests: {collab.testsPassed} ✓</span>
          <span>│ +{collab.totalAdded}/-{collab.totalRemoved}</span>
        </div>
      ) : (
        <div className="imb-footer-chips">
          <button type="button" className="imb-hotkey-chip" onClick={() => dispatch({ kind: 'open-switcher' })}>
            <kbd>S</kbd> TVA
          </button>
          <button type="button" className="imb-hotkey-chip" onClick={() => dispatch({ kind: 'set-board', board: 'book' })}>
            <kbd>B</kbd> Loom
          </button>
          <button type="button" className="imb-hotkey-chip" onClick={() => dispatch({ kind: 'set-board', board: 'observatory' })}>
            <kbd>G</kbd> DAG
          </button>
          <button type="button" className="imb-hotkey-chip" onClick={() => dispatch({ kind: 'set-board', board: 'kanban' })}>
            <kbd>W</kbd> Kanban
          </button>
          <button type="button" className="imb-hotkey-chip" onClick={() => dispatch({ kind: 'set-board', board: 'jira' })}>
            <kbd>I</kbd> Jira
          </button>
          <button type="button" className="imb-hotkey-chip" onClick={() => dispatch({ kind: 'set-board', board: 'workflow' })}>
            <kbd>F</kbd> Flow
          </button>
          {!compactDockMode && (
            <>
              <button type="button" className="imb-hotkey-chip" onClick={() => dispatch({ kind: 'cycle-layout' })}>
                <kbd>L</kbd> {state.layout}
              </button>
              <button type="button" className="imb-hotkey-chip" onClick={() => dispatch({ kind: 'shuffle-personas' })}>
                <kbd>A</kbd> Shuffle
              </button>
              <button type="button" className="imb-hotkey-chip" onClick={() => dispatch({ kind: 'toggle-zoom' })}>
                <kbd>Z</kbd> Zoom
              </button>
              <button type="button" className="imb-hotkey-chip" onClick={() => dispatch({ kind: 'toggle-stealth' })}>
                <kbd>C</kbd> Stealth
              </button>
            </>
          )}
        </div>
      )}
    </footer>
  )
}
