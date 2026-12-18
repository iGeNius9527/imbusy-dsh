/**
 * Interactive 5-Tab In-App Studio Switcher Modal (`StudioSwitcher`, hotkey `s` / `/` / `Cmd+K`).
 *
 * Features non-destructive live background preview:
 * - Hovering or arrowing through items immediately updates the live theater behind the translucent card!
 * - `Space` locks/applies the selection without closing so users can keep tuning across tabs.
 * - `Enter` or clicking an item confirms and closes.
 * - `Esc` or clicking the backdrop rolls back cleanly to the baseline state!
 */
import type { ReactNode } from 'react'
import {
  ALL_CONCRETE_THEMES,
  ALL_PERSONAS,
  BUILTIN_COLLAB_VIEWS,
  BUILTIN_LAYOUTS,
  modalityBadge,
  rgbCss,
  TOKYO_NIGHT,
  DAYLIGHT_PAPER,
  type ThemePalette,
} from '../../core/index.ts'
import type { ThemeSlug } from '../../types.ts'
import {
  ALL_SWITCHER_TABS,
  type ImbusyTheaterSnapshot,
  type SwitcherTabId,
  type TheaterAction,
} from '../controller.ts'
import type { ImbusyLocaleDict } from '../locales.ts'

export interface StudioSwitcherProps {
  readonly state: ImbusyTheaterSnapshot
  readonly theme: ThemePalette
  readonly copy: ImbusyLocaleDict
  readonly dispatch: (action: TheaterAction) => void
}

export function StudioSwitcher({ state, theme, copy, dispatch }: StudioSwitcherProps): ReactNode {
  const sw = state.switcher
  if (!sw) return null

  const tabLabels: Readonly<Record<SwitcherTabId, string>> = {
    views: `1 · ${copy.tabViews}`,
    themes: `2 · ${copy.tabThemes}`,
    missions: `3 · ${copy.tabMissions}`,
    personas: `4 · ${copy.tabPersonas}`,
    layout: `5 · ${copy.tabLayout}`,
  }

  const cursor = sw.cursorByTab[sw.activeTab]

  return (
    <div
      className="imb-modal-backdrop"
      onClick={() => dispatch({ kind: 'switcher-cancel' })}
      role="dialog"
      aria-modal="true"
      aria-label={copy.studioSwitcher}
    >
      <div className="imb-switcher-modal" onClick={(e) => e.stopPropagation()}>
        <div className="imb-switcher-head">
          <div className="imb-switcher-title-row">
            <strong>❖ {copy.studioSwitcher}</strong>
            <span className="imb-live-preview-pill">● {copy.livePreviewBadge}</span>
          </div>
          <button
            type="button"
            className="imb-modal-close"
            onClick={() => dispatch({ kind: 'switcher-cancel' })}
            title="Rollback & Close (Esc)"
          >
            ✕
          </button>
        </div>

        {/* 5 Switcher Tabs */}
        <div className="imb-switcher-tabs">
          {ALL_SWITCHER_TABS.map((tabId) => (
            <button
              key={tabId}
              type="button"
              className={`imb-switcher-tab ${sw.activeTab === tabId ? 'is-active' : ''}`}
              onClick={() => dispatch({ kind: 'switcher-tab', tab: tabId })}
            >
              {tabLabels[tabId]}
            </button>
          ))}
        </div>

        {/* Tab Option List with Hover Live Preview */}
        <div className="imb-switcher-body">
          {sw.activeTab === 'views' &&
            BUILTIN_COLLAB_VIEWS.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                className={`imb-sw-option ${cursor === idx ? 'is-cursor' : ''}`}
                onMouseEnter={() => dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })}
                onClick={() => {
                  dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })
                  dispatch({ kind: 'switcher-confirm' })
                }}
              >
                <div className="imb-sw-opt-main">
                  <strong>{v.titleEn}</strong>
                  <span className="imb-sw-sub">{v.titleZh}</span>
                  <p className="imb-sw-desc">{v.descEn}</p>
                </div>
                <div className="imb-sw-opt-meta">
                  <span className="imb-sw-tag">{v.topologyTag}</span>
                  {v.quickKey && <kbd>{v.quickKey.toUpperCase()}</kbd>}
                </div>
              </button>
            ))}

          {sw.activeTab === 'themes' &&
            (['dsh-auto', ...ALL_CONCRETE_THEMES.map((t) => t.slug)] as ThemeSlug[]).map((slug, idx) => {
              const pal =
                slug === 'dsh-auto'
                  ? theme.isLight
                    ? DAYLIGHT_PAPER
                    : TOKYO_NIGHT
                  : ALL_CONCRETE_THEMES.find((t) => t.slug === slug) ?? TOKYO_NIGHT
              const swatches = [pal.bg, pal.panelBg, pal.accentPrimary, pal.accentSecondary, pal.ok]
              return (
                <button
                  key={slug}
                  type="button"
                  className={`imb-sw-option ${cursor === idx ? 'is-cursor' : ''}`}
                  onMouseEnter={() => dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })}
                  onClick={() => {
                    dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })
                    dispatch({ kind: 'switcher-confirm' })
                  }}
                >
                  <div className="imb-sw-opt-main">
                    <strong>
                      {slug === 'dsh-auto' ? 'DSH Adaptive (Auto Syncs Host Light/Dark)' : pal.name}
                    </strong>
                    <span className="imb-sw-sub">
                      {slug === 'dsh-auto'
                        ? 'Follows DeepSeek Harness appearance automatically'
                        : pal.isLight
                          ? '☀ High-Contrast Studio Paper / Drafting Plotter'
                          : '☾ HDR Vector-CRT Phosphor Dark'}
                    </span>
                  </div>
                  <div className="imb-sw-swatches">
                    {swatches.map((c, si) => (
                      <span
                        key={si}
                        className="imb-swatch-dot"
                        style={{ background: rgbCss(c) }}
                      />
                    ))}
                  </div>
                </button>
              )
            })}

          {sw.activeTab === 'missions' &&
            state.missions.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                className={`imb-sw-option ${cursor === idx ? 'is-cursor' : ''}`}
                onMouseEnter={() => dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })}
                onClick={() => {
                  dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })
                  dispatch({ kind: 'switcher-confirm' })
                }}
              >
                <div className="imb-sw-opt-main">
                  <strong>
                    [{m.ticketPrefix}] {m.company}/{m.repoName}
                  </strong>
                  <span className="imb-sw-sub">⎇ {m.branch}</span>
                  <p className="imb-sw-desc">{m.sprintGoal}</p>
                </div>
                <div className="imb-sw-opt-meta">
                  <span className="imb-sw-tag">
                    {m.kind === 'multimodal-studio' ? 'Multi-Modal Studio' : 'Software Startup'}
                  </span>
                </div>
              </button>
            ))}

          {sw.activeTab === 'personas' && (
            <>
              <div className="imb-sw-action-bar">
                <span>
                  Editing Focused Window #{String((state.collab.nodes[state.focusedIdx]?.slotId ?? 1)).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  className="imb-deck-pill is-accent"
                  onClick={() => dispatch({ kind: 'shuffle-personas' })}
                >
                  🎲 {copy.shufflePersonas} (A)
                </button>
              </div>
              {ALL_PERSONAS.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  className={`imb-sw-option ${cursor === idx ? 'is-cursor' : ''}`}
                  onMouseEnter={() => dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })}
                  onClick={() => {
                    dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })
                    dispatch({ kind: 'switcher-confirm' })
                  }}
                >
                  <div className="imb-sw-opt-main">
                    <strong>
                      <span style={{ color: rgbCss(p.accent) }}>{p.glyph}</span> {p.displayName}{' '}
                      <code>({p.cliCmd})</code>
                    </strong>
                    <span className="imb-sw-sub">
                      {p.vendor} · {p.models[0]}
                    </span>
                    <p className="imb-sw-desc">{p.tagline}</p>
                  </div>
                  <div className="imb-sw-opt-meta">
                    <span className="imb-sw-tag">{modalityBadge(p.modality)}</span>
                  </div>
                </button>
              ))}
            </>
          )}

          {sw.activeTab === 'layout' && (
            <>
              {BUILTIN_LAYOUTS.map((l, idx) => (
                <button
                  key={l.id}
                  type="button"
                  className={`imb-sw-option ${cursor === idx ? 'is-cursor' : ''}`}
                  onMouseEnter={() => dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })}
                  onClick={() => {
                    dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })
                    dispatch({ kind: 'switcher-confirm' })
                  }}
                >
                  <div className="imb-sw-opt-main">
                    <strong>{l.titleEn}</strong>
                    <span className="imb-sw-sub">{l.titleZh}</span>
                    <p className="imb-sw-desc">{l.descEn}</p>
                  </div>
                  <span className="imb-sw-tag">{l.id.toUpperCase()}</span>
                </button>
              ))}

              <div className="imb-sw-section-divider">SWARM SCALE PRESETS & RUNTIME MODES</div>
              {([
                [4, 'Compact Quad Focus (4 Concurrent Agents)'],
                [8, 'Balanced Startup Squad (8 Concurrent Agents)'],
                [14, 'Full Engineering Organization (14 Concurrent Agents)'],
                [20, 'Maximum High-Density Wall Swarm (20 Concurrent Agents)'],
              ] as const).map(([count, label], pIdx) => {
                const idx = BUILTIN_LAYOUTS.length + pIdx
                return (
                  <button
                    key={count}
                    type="button"
                    className={`imb-sw-option ${cursor === idx ? 'is-cursor' : ''}`}
                    onMouseEnter={() => dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })}
                    onClick={() => {
                      dispatch({ kind: 'switcher-cursor', cursor: idx, preview: true })
                      dispatch({ kind: 'switcher-confirm' })
                    }}
                  >
                    <div className="imb-sw-opt-main">
                      <strong>{label}</strong>
                    </div>
                    <span className="imb-sw-tag">{count} AGENTS</span>
                  </button>
                )
              })}

              <div className="imb-sw-toggles-row">
                <button
                  type="button"
                  className={`imb-filter-chip ${state.stealth ? 'is-active' : ''}`}
                  onClick={() => dispatch({ kind: 'toggle-stealth' })}
                >
                  Stealth Mode: {state.stealth ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  className={`imb-filter-chip ${state.eco ? 'is-active' : ''}`}
                  onClick={() => dispatch({ kind: 'toggle-eco' })}
                >
                  Eco Low-Power (10 FPS): {state.eco ? 'ON' : 'OFF'}
                </button>
              </div>
            </>
          )}
        </div>

        <div className="imb-switcher-foot">
          <span className="imb-dim">{copy.switcherHint}</span>
          <div className="imb-switcher-foot-btns">
            <button
              type="button"
              className="imb-deck-pill"
              onClick={() => dispatch({ kind: 'switcher-apply-stay' })}
            >
              Apply & Stay (Space)
            </button>
            <button
              type="button"
              className="imb-deck-pill is-primary"
              onClick={() => dispatch({ kind: 'switcher-confirm' })}
            >
              Confirm (Enter)
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
