/**
 * Unified Modern HD App UX Root Container (`ImbusyTheaterApp`) &
 * Plugins Manager Configuration Card (`ImbusyPluginConfigCard`).
 */
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import {
  ALL_CONCRETE_THEMES,
  ALL_SWITCHER_TABS,
  BUILTIN_COLLAB_VIEWS,
  BUILTIN_LAYOUTS,
  rgbCss,
  themeCssVariables,
} from './theater-imports.ts'
import type { ImbusyTheaterSnapshot, TheaterAction } from '../controller.ts'
import { en, zh, type ImbusyLocaleDict, type ImbusyLocaleKey } from '../locales.ts'
import { CollabStage } from './CollabViews.tsx'
import { CommandDeck } from './CommandDeck.tsx'
import { FooterRibbon } from './FooterRibbon.tsx'
import { HelpCatalogModal } from './HelpCatalogModal.tsx'
import { ImbusyLoomGlyph } from './Icons.tsx'
import { StudioSwitcher } from './StudioSwitcher.tsx'

export interface TheaterComponentInjectedProps {
  readonly useTheater?: <R>(selector: (snap: ImbusyTheaterSnapshot) => R) => R
  readonly t?: (key: ImbusyLocaleKey) => string
  readonly dispatch: (action: TheaterAction) => void
  readonly attachViewer: () => () => void
  readonly getInitialSnapshot: () => ImbusyTheaterSnapshot
  readonly layoutSeed: () => number
  readonly onOpenFullStudio?: () => void
}

function resolveCopy(t?: (key: ImbusyLocaleKey) => string): ImbusyLocaleDict {
  if (!t) return zh
  const sample = t('panelLabel')
  if (!sample || sample === 'panelLabel') return zh
  return {
    panelLabel: t('panelLabel'),
    headerButton: t('headerButton'),
    headerTooltip: t('headerTooltip'),
    guideTitle: t('guideTitle'),
    guideDescription: t('guideDescription'),
    openFullStudio: t('openFullStudio'),
    openDock: t('openDock'),
    studioSwitcher: t('studioSwitcher'),
    livePreviewBadge: t('livePreviewBadge'),
    tabViews: t('tabViews'),
    tabThemes: t('tabThemes'),
    tabMissions: t('tabMissions'),
    tabPersonas: t('tabPersonas'),
    tabLayout: t('tabLayout'),
    switcherHint: t('switcherHint'),
    polarityToggle: t('polarityToggle'),
    pause: t('pause'),
    resume: t('resume'),
    reroll: t('reroll'),
    shufflePersonas: t('shufflePersonas'),
    stealthMode: t('stealthMode'),
    ecoMode: t('ecoMode'),
    zoomAgent: t('zoomAgent'),
    unzoomAgent: t('unzoomAgent'),
    fullscreen: t('fullscreen'),
    exitFullscreen: t('exitFullscreen'),
    helpTitle: t('helpTitle'),
    zeroTokensBadge: t('zeroTokensBadge'),
    launchTheater: t('launchTheater'),
    pluginCardDesc: t('pluginCardDesc'),
  }
}

export function ImbusyTheaterView({
  surface,
  useTheater,
  t,
  dispatch,
  attachViewer,
  getInitialSnapshot,
  layoutSeed,
  onOpenFullStudio,
}: TheaterComponentInjectedProps & { readonly surface: 'main' | 'sidebar-right' }): ReactNode {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const state = useTheater ? useTheater((s) => s) : getInitialSnapshot()
  const copy = resolveCopy(t)
  const theme = state.palette
  const cssVars = themeCssVariables(theme)
  const compactDockMode = surface === 'sidebar-right'

  // Start/stop simulation animation loop smoothly based on live visibility
  useEffect(() => {
    return attachViewer()
  }, [attachViewer])

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const target = e.target as HTMLElement | null
    const isInput =
      target?.tagName === 'INPUT'
      || target?.tagName === 'TEXTAREA'
      || target?.isContentEditable

    if (isInput && e.key !== 'Escape') return

    // Studio Switcher Modal navigation
    if (state.switcher) {
      if (e.key === 'Escape') {
        e.preventDefault()
        dispatch({ kind: 'switcher-cancel' })
        return
      }
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault()
        dispatch({ kind: 'switcher-step', delta: 1 })
        return
      }
      if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault()
        dispatch({ kind: 'switcher-step', delta: -1 })
        return
      }
      if (e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey)) {
        e.preventDefault()
        const curIdx = ALL_SWITCHER_TABS.indexOf(state.switcher.activeTab)
        const nextTab = ALL_SWITCHER_TABS[(curIdx + 1) % ALL_SWITCHER_TABS.length]!
        dispatch({ kind: 'switcher-tab', tab: nextTab })
        return
      }
      if (e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey)) {
        e.preventDefault()
        const curIdx = ALL_SWITCHER_TABS.indexOf(state.switcher.activeTab)
        const nextTab = ALL_SWITCHER_TABS[(curIdx + ALL_SWITCHER_TABS.length - 1) % ALL_SWITCHER_TABS.length]!
        dispatch({ kind: 'switcher-tab', tab: nextTab })
        return
      }
      if (e.key >= '1' && e.key <= '5') {
        e.preventDefault()
        const tab = ALL_SWITCHER_TABS[Number(e.key) - 1]
        if (tab) dispatch({ kind: 'switcher-tab', tab })
        return
      }
      if (e.key === ' ') {
        e.preventDefault()
        dispatch({ kind: 'switcher-apply-stay' })
        return
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        dispatch({ kind: 'switcher-confirm' })
        return
      }
      return
    }

    if (e.key === 'Escape') {
      if (state.helpOpen || state.zoomed || state.immersiveFullscreen) {
        e.preventDefault()
        dispatch({ kind: 'close-modals' })
      }
      return
    }

    if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'p')) {
      e.preventDefault()
      dispatch({ kind: 'open-switcher' })
      return
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return

    switch (e.key) {
      case 's':
      case 'S':
      case '/':
        e.preventDefault()
        dispatch({ kind: 'open-switcher' })
        break
      case 'd':
      case 'D':
        e.preventDefault()
        dispatch({ kind: 'toggle-polarity' })
        break
      case 'b':
        e.preventDefault()
        dispatch({ kind: 'cycle-board', reverse: false })
        break
      case 'B':
        e.preventDefault()
        dispatch({ kind: 'cycle-board', reverse: true })
        break
      case 'g':
      case 'G':
        e.preventDefault()
        dispatch({ kind: 'set-board', board: state.board === 'observatory' ? 'book' : 'observatory' })
        break
      case 'w':
      case 'W':
        e.preventDefault()
        dispatch({ kind: 'set-board', board: state.board === 'kanban' ? 'book' : 'kanban' })
        break
      case 'i':
      case 'I':
        e.preventDefault()
        dispatch({ kind: 'set-board', board: state.board === 'jira' ? 'book' : 'jira' })
        break
      case 'f':
      case 'F':
        e.preventDefault()
        dispatch({ kind: 'set-board', board: state.board === 'workflow' ? 'book' : 'workflow' })
        break
      case 't':
        e.preventDefault()
        dispatch({ kind: 'cycle-theme', reverse: false })
        break
      case 'T':
        e.preventDefault()
        dispatch({ kind: 'cycle-theme', reverse: true })
        break
      case 'm':
      case 'M':
        e.preventDefault()
        dispatch({ kind: 'cycle-mission', reverse: e.shiftKey })
        break
      case 'l':
      case 'L':
      case 'v':
      case 'V':
        e.preventDefault()
        dispatch({ kind: 'cycle-layout', reverse: e.shiftKey })
        break
      case 'p':
      case 'P':
        e.preventDefault()
        dispatch({ kind: 'cycle-focused-persona', reverse: e.shiftKey })
        break
      case 'a':
      case 'A':
        e.preventDefault()
        dispatch({ kind: 'shuffle-personas' })
        break
      case 'r':
      case 'R':
        e.preventDefault()
        dispatch({ kind: 'reroll' })
        break
      case '+':
      case '=':
        e.preventDefault()
        dispatch({ kind: 'add-agent' })
        break
      case '-':
      case '_':
        e.preventDefault()
        dispatch({ kind: 'remove-agent' })
        break
      case '[':
        e.preventDefault()
        dispatch({ kind: 'adjust-speed', delta: 'slower' })
        break
      case ']':
        e.preventDefault()
        dispatch({ kind: 'adjust-speed', delta: 'faster' })
        break
      case ' ':
        e.preventDefault()
        dispatch({ kind: 'toggle-pause' })
        break
      case 'z':
      case 'Z':
      case 'Enter':
        e.preventDefault()
        dispatch({ kind: 'toggle-zoom' })
        break
      case 'c':
      case 'C':
        e.preventDefault()
        dispatch({ kind: 'toggle-stealth' })
        break
      case '?':
        e.preventDefault()
        dispatch({ kind: 'toggle-help' })
        break
      case 'Tab':
        e.preventDefault()
        dispatch({ kind: 'cycle-focus', reverse: e.shiftKey })
        break
      case 'ArrowLeft':
      case 'h':
        e.preventDefault()
        dispatch({ kind: 'spatial-focus', dir: 'left' })
        break
      case 'ArrowRight':
        e.preventDefault()
        dispatch({ kind: 'spatial-focus', dir: 'right' })
        break
      case 'ArrowUp':
      case 'k':
        e.preventDefault()
        dispatch({ kind: 'spatial-focus', dir: 'up' })
        break
      case 'ArrowDown':
      case 'j':
        e.preventDefault()
        dispatch({ kind: 'spatial-focus', dir: 'down' })
        break
      default:
        if (e.key >= '1' && e.key <= '9') {
          const idx = Number(e.key) - 1
          if (idx < state.collab.nodes.length) {
            e.preventDefault()
            dispatch({ kind: 'focus-agent', index: idx })
          }
        }
        break
    }
  }

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      data-polarity={theme.isLight ? 'light' : 'dark'}
      onKeyDown={handleKeyDown}
      className={`imb-root ${theme.isLight ? 'is-light' : 'is-dark'} ${surface === 'main' ? 'is-main-surface' : 'is-dock-surface'} ${state.immersiveFullscreen && surface === 'main' ? 'is-fullscreen' : ''}`}
      style={cssVars as Record<string, string>}
    >
      <CommandDeck
        state={state}
        theme={theme}
        copy={copy}
        compactDockMode={compactDockMode}
        onOpenFullStudio={onOpenFullStudio}
        dispatch={dispatch}
      />

      <main className="imb-main-stage">
        <CollabStage
          board={state.board}
          layout={state.layout}
          layoutSeed={layoutSeed()}
          snapshot={state.collab}
          theme={theme}
          zoomed={state.zoomed}
          compactDockMode={compactDockMode}
          jiraFilter={state.jiraFilter}
          jiraSearch={state.jiraSearch}
          dispatch={dispatch}
        />
      </main>

      <FooterRibbon
        state={state}
        theme={theme}
        compactDockMode={compactDockMode}
        dispatch={dispatch}
      />

      <StudioSwitcher state={state} theme={theme} copy={copy} dispatch={dispatch} />
      <HelpCatalogModal open={state.helpOpen} theme={theme} copy={copy} dispatch={dispatch} />
    </div>
  )
}

/**
 * Interactive Configuration & Quick-Launch Card rendered inside DeepSeek Harness's
 * Plugins Manager page (`plugins.bundle.config`, `key: 'imbusy-dsh'`).
 */
export function ImbusyPluginConfigCard({
  useTheater,
  t,
  dispatch,
  getInitialSnapshot,
  onOpenFullStudio,
}: {
  readonly useTheater?: <R>(selector: (snap: ImbusyTheaterSnapshot) => R) => R
  readonly t?: (key: ImbusyLocaleKey) => string
  readonly dispatch: (action: TheaterAction) => void
  readonly getInitialSnapshot: () => ImbusyTheaterSnapshot
  readonly onOpenFullStudio: () => void
}): ReactNode {
  const state = useTheater ? useTheater((s) => s) : getInitialSnapshot()
  const copy = t ? resolveCopy(t) : en

  return (
    <div className="imb-plugin-cfg-card">
      <div className="imb-plugin-cfg-header">
        <div className="imb-plugin-cfg-title">
          <ImbusyLoomGlyph size={20} active={true} />
          <div>
            <strong>TVA · Temporal Loom Bureau</strong>
            <p>{copy.pluginCardDesc}</p>
          </div>
        </div>
        <button type="button" className="imb-launch-btn" onClick={onOpenFullStudio}>
          ❖ {copy.launchTheater}
        </button>
      </div>

      <div className="imb-plugin-cfg-grid">
        <label className="imb-cfg-field">
          <span>{copy.tabViews}</span>
          <select
            value={state.board}
            onChange={(e) =>
              dispatch({ kind: 'set-board', board: e.target.value as ImbusyTheaterSnapshot['board'] })
            }
          >
            {BUILTIN_COLLAB_VIEWS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.titleEn} ({v.titleZh})
              </option>
            ))}
          </select>
        </label>

        <label className="imb-cfg-field">
          <span>{copy.tabThemes}</span>
          <select
            value={state.themeSlug}
            onChange={(e) =>
              dispatch({ kind: 'set-theme', theme: e.target.value as ImbusyTheaterSnapshot['themeSlug'] })
            }
          >
            <option value="dsh-auto">DSH Adaptive (Auto Light/Dark)</option>
            {ALL_CONCRETE_THEMES.map((th) => (
              <option key={th.slug} value={th.slug}>
                {th.name} {th.isLight ? '☀' : '☾'}
              </option>
            ))}
          </select>
        </label>

        <label className="imb-cfg-field">
          <span>{copy.tabMissions}</span>
          <select
            value={state.missionIdx}
            onChange={(e) => dispatch({ kind: 'set-mission', index: Number(e.target.value) })}
          >
            {state.missions.map((m, idx) => (
              <option key={m.id} value={idx}>
                [{m.ticketPrefix}] {m.company}/{m.repoName} — {m.sprintGoal}
              </option>
            ))}
          </select>
        </label>

        <label className="imb-cfg-field">
          <span>{copy.tabLayout}</span>
          <select
            value={state.layout}
            onChange={(e) =>
              dispatch({ kind: 'set-layout', layout: e.target.value as ImbusyTheaterSnapshot['layout'] })
            }
          >
            {BUILTIN_LAYOUTS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.titleEn} ({l.titleZh})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="imb-plugin-cfg-chips">
        <span className="imb-cfg-chip-label">Swarm Scale:</span>
        {[4, 8, 10, 14, 20].map((cnt) => (
          <button
            key={cnt}
            type="button"
            className={`imb-cfg-preset ${state.collab.nodes.length === cnt ? 'is-selected' : ''}`}
            onClick={() => dispatch({ kind: 'set-agent-count', count: cnt })}
          >
            {cnt} Agents
          </button>
        ))}
        <span
          className="imb-cfg-swatch-preview"
          style={{
            background: rgbCss(state.palette.panelBg),
            color: rgbCss(state.palette.accentPrimary),
            borderColor: rgbCss(state.palette.borderMuted),
          }}
        >
          0 LLM Tokens · {state.collab.nodes.length} Active Fibers
        </span>
      </div>
    </div>
  )
}
