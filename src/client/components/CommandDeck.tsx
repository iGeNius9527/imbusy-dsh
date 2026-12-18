/**
 * Top Glassmorphic App Command Deck (`CommandDeck`):
 * Displays Mission/Repo/Branch pill, Sacred Timeline 5-Gate Rail, Coherence & Zero-Token badge,
 * and tactile interactive Switcher capsules (`❖ View ▾`, `☀/☾ Theme ▾`, Polarity toggle, Agents `+/-`, Speed, Pause, Reroll, Expand).
 */
import type { ReactNode } from 'react'
import {
  BUILTIN_COLLAB_VIEWS,
  keyGateFg,
  rgbCss,
  stageColorThemed,
  type ThemePalette,
} from '../../core/index.ts'
import type { ImbusyTheaterSnapshot, TheaterAction } from '../controller.ts'
import type { ImbusyLocaleDict } from '../locales.ts'
import { ExpandIcon, PolarityIcon } from './Icons.tsx'

export interface CommandDeckProps {
  readonly state: ImbusyTheaterSnapshot
  readonly theme: ThemePalette
  readonly copy: ImbusyLocaleDict
  readonly compactDockMode?: boolean
  readonly onOpenFullStudio?: () => void
  readonly dispatch: (action: TheaterAction) => void
}

export function CommandDeck({
  state,
  theme,
  copy,
  compactDockMode = false,
  onOpenFullStudio,
  dispatch,
}: CommandDeckProps): ReactNode {
  const { collab } = state
  const viewMeta = BUILTIN_COLLAB_VIEWS.find((v) => v.id === state.board) ?? BUILTIN_COLLAB_VIEWS[0]!
  const gold = keyGateFg(theme)

  return (
    <header className={`imb-command-deck ${compactDockMode ? 'is-compact' : ''}`} data-window-drag="">
      {/* Left: Company / Repo / Branch Mission Capsule */}
      <div className="imb-deck-left" data-no-drag="">
        <button
          type="button"
          className="imb-mission-pill"
          title="Click to switch Startup / Studio Mission Epic (M)"
          onClick={() => dispatch({ kind: 'open-switcher', tab: 'missions' })}
        >
          <span className="imb-brand-diamond" style={{ color: rgbCss(gold) }}>❖</span>
          <span className="imb-repo-title">
            {collab.mission.company}/<strong>{collab.mission.repoName}</strong>
          </span>
          {!compactDockMode && <span className="imb-branch-tag">⎇ {collab.mission.branch}</span>}
          <span className="imb-caret">▾</span>
        </button>

        {!compactDockMode && (
          <div className="imb-zero-token-pill" title={copy.zeroTokensBadge}>
            <span className="imb-live-dot" />
            <span>0 TOKENS</span>
            <span className="imb-dim">· {collab.coherencePct.toFixed(1)}% COHERENCE</span>
          </div>
        )}
      </div>

      {/* Center: 5-Gate Sacred Timeline Rail */}
      {!compactDockMode && (
        <div className="imb-sacred-rail" data-no-drag="">
          {collab.gates
            .filter((g) => g.status.kind !== 'absent')
            .map((g, i, arr) => {
              const stCol = stageColorThemed(g.stage, theme)
              const isKey = g.status.kind === 'active-gate'
              const isDone = g.status.kind === 'locked-done'
              return (
                <div key={g.gateLabel} className="imb-rail-node-wrap">
                  <div
                    className={`imb-rail-chip ${isKey ? 'is-key' : ''} ${isDone ? 'is-done' : ''}`}
                    style={{
                      borderColor: isKey
                        ? rgbCss(gold, 0.9)
                        : isDone
                          ? rgbCss(theme.ok, 0.55)
                          : rgbCss(stCol, 0.35),
                    }}
                  >
                    <span style={{ color: isKey ? rgbCss(gold) : isDone ? rgbCss(theme.ok) : rgbCss(stCol) }}>
                      {isDone ? '✓' : isKey ? '★' : '·'} {g.gateLabel}
                    </span>
                    <span className="imb-rail-pct">{g.progressPct}%</span>
                  </div>
                  {i < arr.length - 1 && <span className="imb-rail-arrow">→</span>}
                </div>
              )
            })}
        </div>
      )}

      {/* Right: Interactive Studio Switcher Capsules & Controls */}
      <div className="imb-deck-right" data-no-drag="">
        <button
          type="button"
          className="imb-deck-pill is-accent"
          title="Switch Collaboration UI Paradigm (S / B)"
          onClick={() => dispatch({ kind: 'open-switcher', tab: 'views' })}
        >
          <span>❖ {viewMeta.shortLabel}</span>
          <span className="imb-caret">▾</span>
        </button>

        {!compactDockMode && (
          <button
            type="button"
            className="imb-deck-pill"
            title="Switch Color Theme (T)"
            onClick={() => dispatch({ kind: 'open-switcher', tab: 'themes' })}
          >
            <span>{state.themeSlug === 'dsh-auto' ? `Auto · ${theme.name}` : theme.name}</span>
            <span className="imb-caret">▾</span>
          </button>
        )}

        <button
          type="button"
          className="imb-deck-icon-btn"
          title={copy.polarityToggle}
          onClick={() => dispatch({ kind: 'toggle-polarity' })}
        >
          <PolarityIcon isLight={theme.isLight} />
        </button>

        {/* Agent Count Stepper */}
        <div className="imb-stepper-group" title="Concurrent Multi-Agent Swarm Size (+/-)">
          <button
            type="button"
            className="imb-stepper-btn"
            onClick={() => dispatch({ kind: 'remove-agent' })}
            aria-label="Remove agent"
          >
            −
          </button>
          <button
            type="button"
            className="imb-stepper-value"
            onClick={() => dispatch({ kind: 'open-switcher', tab: 'layout' })}
          >
            {collab.nodes.length} ag
          </button>
          <button
            type="button"
            className="imb-stepper-btn"
            onClick={() => dispatch({ kind: 'add-agent' })}
            aria-label="Add agent"
          >
            +
          </button>
        </div>

        {!compactDockMode && (
          <button
            type="button"
            className="imb-deck-pill"
            title="Adjust Stream Velocity ([ / ])"
            onClick={() => dispatch({ kind: 'adjust-speed', delta: 'faster' })}
          >
            {state.speed}x
          </button>
        )}

        <button
          type="button"
          className={`imb-deck-icon-btn ${state.paused ? 'is-active' : ''}`}
          title={state.paused ? `${copy.resume} (Space)` : `${copy.pause} (Space)`}
          onClick={() => dispatch({ kind: 'toggle-pause' })}
        >
          {state.paused ? '▶' : '⏸'}
        </button>

        <button
          type="button"
          className="imb-deck-icon-btn"
          title={`${copy.reroll} (R)`}
          onClick={() => dispatch({ kind: 'reroll' })}
        >
          🎲
        </button>

        {compactDockMode && onOpenFullStudio ? (
          <button
            type="button"
            className="imb-deck-pill is-primary"
            title={copy.openFullStudio}
            onClick={onOpenFullStudio}
          >
            <span>⤢ {copy.openFullStudio}</span>
          </button>
        ) : (
          <button
            type="button"
            className={`imb-deck-icon-btn ${state.immersiveFullscreen ? 'is-active' : ''}`}
            title={state.immersiveFullscreen ? copy.exitFullscreen : copy.fullscreen}
            onClick={() => dispatch({ kind: 'toggle-fullscreen' })}
          >
            <ExpandIcon collapse={state.immersiveFullscreen} />
          </button>
        )}

        <button
          type="button"
          className="imb-deck-icon-btn"
          title={`${copy.helpTitle} (?)`}
          onClick={() => dispatch({ kind: 'toggle-help' })}
        >
          ?
        </button>
      </div>
    </header>
  )
}
