/**
 * All 7 Pluggable Multi-Agent Collaboration UI Paradigms across 3 Orthogonal Perspectives:
 * - Story-Tree Perspective: `book`, `observatory` (`g`), `dock`
 * - Task / Jira Perspective: `kanban` (`w`), `jira` (`i`)
 * - Workflow / Dataflow Perspective: `workflow` (`f`)
 * - Pure Swarm Viewport: `minimal`
 */
import type { ReactNode } from 'react'
import {
  adaptAccent,
  ALL_FLOW_LANES,
  computeTiles,
  keyGateFg,
  modalityBadge,
  modalityIcon,
  pillFgOn,
  projectTaskTickets,
  projectWorkflowColumns,
  rgbCss,
  stageColorThemed,
  stageShortName,
  syncFg,
  telemetryCompactBadge,
  type CollabNode,
  type CollabSnapshot,
  type EdgeFlowState,
  type FlowLane,
  type ThemePalette,
  type TileRect,
} from '../../core/index.ts'
import type { CollabViewId, LayoutStrategyId } from '../../types.ts'
import type { JiraFilterMode, TheaterAction } from '../controller.ts'
import { AgentWindowCard } from './AgentWindowCard.tsx'
import { LoomVectorCanvas } from './LoomVectorCanvas.tsx'

export interface CollabStageProps {
  readonly board: CollabViewId
  readonly layout: LayoutStrategyId
  readonly layoutSeed: number
  readonly snapshot: CollabSnapshot
  readonly theme: ThemePalette
  readonly zoomed: boolean
  readonly compactDockMode?: boolean
  readonly jiraFilter: JiraFilterMode
  readonly jiraSearch: string
  readonly dispatch: (action: TheaterAction) => void
}

export function CollabStage({
  board,
  layout,
  layoutSeed,
  snapshot,
  theme,
  zoomed,
  compactDockMode = false,
  jiraFilter,
  jiraSearch,
  dispatch,
}: CollabStageProps): ReactNode {
  const focusedNode = snapshot.nodes.find((n) => n.isFocused) ?? snapshot.nodes[0]

  // Single-Agent Full Zoom (`z`)
  if (zoomed && focusedNode) {
    return (
      <div className="imb-stage-zoom">
        <AgentWindowCard
          node={focusedNode}
          repoName={snapshot.mission.repoName}
          branch={snapshot.mission.branch}
          theme={theme}
          compact={false}
          zoomed={true}
          animPhase={snapshot.animPhase}
          onFocus={() => dispatch({ kind: 'focus-agent', index: focusedNode.index })}
          onToggleZoom={() => dispatch({ kind: 'toggle-zoom' })}
          onCyclePersona={() => dispatch({ kind: 'cycle-focused-persona' })}
          onFocusBlocker={(bi) => {
            dispatch({ kind: 'focus-agent', index: bi })
          }}
        />
      </div>
    )
  }

  // In narrow Right-Sidebar Dock mode, adapt `book` to top-observatory + stacked/grid swarm for crisp legibility
  const effectiveBoard: CollabViewId =
    compactDockMode && board === 'book' ? 'observatory' : board

  switch (effectiveBoard) {
    case 'book':
      return (
        <BookSpineStage
          layout={layout}
          layoutSeed={layoutSeed}
          snapshot={snapshot}
          theme={theme}
          dispatch={dispatch}
        />
      )
    case 'observatory':
      return (
        <ObservatoryStage
          layout={layout}
          layoutSeed={layoutSeed}
          snapshot={snapshot}
          theme={theme}
          compactDockMode={compactDockMode}
          dispatch={dispatch}
        />
      )
    case 'kanban':
      return (
        <KanbanFlowStage
          layout={layout}
          layoutSeed={layoutSeed}
          snapshot={snapshot}
          theme={theme}
          compactDockMode={compactDockMode}
          dispatch={dispatch}
        />
      )
    case 'jira':
      return (
        <JiraMatrixStage
          layout={layout}
          layoutSeed={layoutSeed}
          snapshot={snapshot}
          theme={theme}
          compactDockMode={compactDockMode}
          jiraFilter={jiraFilter}
          jiraSearch={jiraSearch}
          dispatch={dispatch}
        />
      )
    case 'workflow':
      return (
        <WorkflowPipelineStage
          layout={layout}
          layoutSeed={layoutSeed}
          snapshot={snapshot}
          theme={theme}
          compactDockMode={compactDockMode}
          dispatch={dispatch}
        />
      )
    case 'dock':
      return (
        <RightDockStage
          layout={layout}
          layoutSeed={layoutSeed}
          snapshot={snapshot}
          theme={theme}
          compactDockMode={compactDockMode}
          dispatch={dispatch}
        />
      )
    case 'minimal':
      return (
        <div className="imb-stage-full">
          <TiledAgentSwarm
            nodes={snapshot.nodes}
            repoName={snapshot.mission.repoName}
            branch={snapshot.mission.branch}
            layout={layout}
            layoutSeed={layoutSeed}
            theme={theme}
            animPhase={snapshot.animPhase}
            aspectRatio={compactDockMode ? 0.85 : 1.75}
            dispatch={dispatch}
          />
        </div>
      )
  }
}

// ─── Reusable Animated Tiled Agent Swarm ───

function TiledAgentSwarm({
  nodes,
  indices,
  tiles: precomputedTiles,
  repoName,
  branch,
  layout,
  layoutSeed,
  theme,
  animPhase,
  aspectRatio = 1.6,
  dispatch,
}: {
  readonly nodes: readonly CollabNode[]
  readonly indices?: readonly number[]
  readonly tiles?: readonly TileRect[]
  readonly repoName: string
  readonly branch: string
  readonly layout: LayoutStrategyId
  readonly layoutSeed: number
  readonly theme: ThemePalette
  readonly animPhase: number
  readonly aspectRatio?: number
  readonly dispatch: (action: TheaterAction) => void
}): ReactNode {
  const chosenIndices = indices ?? nodes.map((n) => n.index)
  const tiles =
    precomputedTiles
    ?? computeTiles(layout, { x: 0, y: 0, w: 100, h: 100 }, chosenIndices.length, layoutSeed, aspectRatio)

  const dense = chosenIndices.length >= 8

  return (
    <div className="imb-swarm-field">
      {chosenIndices.map((nodeIdx, pos) => {
        const node = nodes[nodeIdx]
        const rect = tiles[pos]
        if (!node || !rect) return null
        const compactCard = dense || rect.w < 36 || rect.h < 34
        return (
          <div
            key={node.slotId}
            className="imb-tile-slot"
            style={{
              left: `${rect.x}%`,
              top: `${rect.y}%`,
              width: `${rect.w}%`,
              height: `${rect.h}%`,
            }}
          >
            <AgentWindowCard
              node={node}
              repoName={repoName}
              branch={branch}
              theme={theme}
              compact={compactCard}
              animPhase={animPhase}
              onFocus={() => dispatch({ kind: 'focus-agent', index: node.index })}
              onToggleZoom={() => {
                dispatch({ kind: 'focus-agent', index: node.index })
                dispatch({ kind: 'toggle-zoom' })
              }}
              onCyclePersona={() => {
                dispatch({ kind: 'focus-agent', index: node.index })
                dispatch({ kind: 'cycle-focused-persona' })
              }}
              onFocusBlocker={(bi) => dispatch({ kind: 'focus-agent', index: bi })}
            />
          </div>
        )
      })}
    </div>
  )
}

// ─── 1. Book Spine View (`book`: Dual-Page Terminals + Central Retina Chrono-Loom Spine) ───

function BookSpineStage({
  layout,
  layoutSeed,
  snapshot,
  theme,
  dispatch,
}: {
  readonly layout: LayoutStrategyId
  readonly layoutSeed: number
  readonly snapshot: CollabSnapshot
  readonly theme: ThemePalette
  readonly dispatch: (action: TheaterAction) => void
}): ReactNode {
  const leftIndices: number[] = []
  const rightIndices: number[] = []
  snapshot.nodes.forEach((n, i) => {
    if (i % 2 === 0) leftIndices.push(n.index)
    else rightIndices.push(n.index)
  })

  const leftTiles = computeTiles(layout, { x: 0, y: 0, w: 100, h: 100 }, leftIndices.length, layoutSeed, 0.92)
  const rightTiles = computeTiles(
    layout,
    { x: 0, y: 0, w: 100, h: 100 },
    rightIndices.length,
    layoutSeed ^ 0x9e3779b9,
    0.92,
  )

  return (
    <div className="imb-book-stage">
      <div className="imb-book-page">
        <TiledAgentSwarm
          nodes={snapshot.nodes}
          indices={leftIndices}
          tiles={leftTiles}
          repoName={snapshot.mission.repoName}
          branch={snapshot.mission.branch}
          layout={layout}
          layoutSeed={layoutSeed}
          theme={theme}
          animPhase={snapshot.animPhase}
          dispatch={dispatch}
        />
      </div>

      <aside className="imb-book-spine">
        <div className="imb-spine-canvas-cell">
          <LoomVectorCanvas
            mode="spine"
            snapshot={snapshot}
            theme={theme}
            leftTiles={leftTiles}
            rightTiles={rightTiles}
            leftIndices={leftIndices}
            rightIndices={rightIndices}
            onSelectNode={(idx) => dispatch({ kind: 'focus-agent', index: idx })}
            onDoubleClickNode={(idx) => {
              dispatch({ kind: 'focus-agent', index: idx })
              dispatch({ kind: 'toggle-zoom' })
            }}
          />
        </div>
        <div className="imb-spine-hud-stack">
          <CausalGateMatrixCard snapshot={snapshot} theme={theme} />
          <CausalChronicleCard snapshot={snapshot} theme={theme} compact={true} />
        </div>
      </aside>

      <div className="imb-book-page">
        <TiledAgentSwarm
          nodes={snapshot.nodes}
          indices={rightIndices}
          tiles={rightTiles}
          repoName={snapshot.mission.repoName}
          branch={snapshot.mission.branch}
          layout={layout}
          layoutSeed={layoutSeed ^ 0x9e3779b9}
          theme={theme}
          animPhase={snapshot.animPhase}
          dispatch={dispatch}
        />
      </div>
    </div>
  )
}

// ─── 2. Yggdrasil Panoramic Observatory (`observatory` [`g`]) ───

function ObservatoryStage({
  layout,
  layoutSeed,
  snapshot,
  theme,
  compactDockMode,
  dispatch,
}: {
  readonly layout: LayoutStrategyId
  readonly layoutSeed: number
  readonly snapshot: CollabSnapshot
  readonly theme: ThemePalette
  readonly compactDockMode: boolean
  readonly dispatch: (action: TheaterAction) => void
}): ReactNode {
  return (
    <div className="imb-topdeck-stage">
      <div className="imb-observatory-deck">
        <div className="imb-observatory-canvas">
          <LoomVectorCanvas
            mode="observatory"
            snapshot={snapshot}
            theme={theme}
            onSelectNode={(idx) => dispatch({ kind: 'focus-agent', index: idx })}
            onDoubleClickNode={(idx) => {
              dispatch({ kind: 'focus-agent', index: idx })
              dispatch({ kind: 'toggle-zoom' })
            }}
          />
        </div>
        {!compactDockMode && (
          <div className="imb-observatory-side">
            <CausalGateMatrixCard snapshot={snapshot} theme={theme} />
            <CausalChronicleCard snapshot={snapshot} theme={theme} compact={true} />
          </div>
        )}
      </div>

      <div className="imb-bottom-swarm">
        <TiledAgentSwarm
          nodes={snapshot.nodes}
          repoName={snapshot.mission.repoName}
          branch={snapshot.mission.branch}
          layout={layout}
          layoutSeed={layoutSeed}
          theme={theme}
          animPhase={snapshot.animPhase}
          aspectRatio={compactDockMode ? 0.9 : 2.2}
          dispatch={dispatch}
        />
      </div>
    </div>
  )
}

// ─── 3. Agile Sprint Kanban Flow (`kanban` [`w`]) ───

const LANE_TITLES: Readonly<Record<FlowLane, { readonly title: string; readonly icon: string }>> = {
  blocked: { title: 'QUEUED / BLOCKED', icon: '◷' },
  'in-progress': { title: 'IN PROGRESS', icon: '★' },
  'verifying-handoff': { title: 'VERIFY & HANDOFF', icon: '↯' },
  'merged-done': { title: 'LOCKED / READY', icon: '✓' },
}

function KanbanFlowStage({
  layout,
  layoutSeed,
  snapshot,
  theme,
  compactDockMode,
  dispatch,
}: {
  readonly layout: LayoutStrategyId
  readonly layoutSeed: number
  readonly snapshot: CollabSnapshot
  readonly theme: ThemePalette
  readonly compactDockMode: boolean
  readonly dispatch: (action: TheaterAction) => void
}): ReactNode {
  const tickets = projectTaskTickets(snapshot)
  const totalSp = tickets.reduce((acc, t) => acc + t.storyPoints, 0)
  const doneSp = tickets
    .filter((t) => t.lane === 'merged-done')
    .reduce((acc, t) => acc + t.storyPoints, 0)
  const gold = keyGateFg(theme)

  return (
    <div className="imb-topdeck-stage">
      <div className="imb-kanban-deck">
        <div className="imb-kanban-topbar">
          <div className="imb-kanban-title">
            <span className="imb-lens-pill">[TASK / AGILE]</span>
            <strong>Sprint #{snapshot.sprintNumber} Kanban Flow</strong>
            <span className="imb-dim">· {snapshot.mission.sprintGoal}</span>
          </div>
          <div className="imb-burnup-meter">
            <span>Story Points Burnup:</span>
            <strong>
              {doneSp} / {totalSp} SP
            </strong>
            <div className="imb-burnup-bar">
              <div
                className="imb-burnup-fill"
                style={{
                  width: `${Math.round((doneSp / Math.max(1, totalSp)) * 100)}%`,
                  background: rgbCss(theme.ok),
                }}
              />
            </div>
          </div>
        </div>

        <div className={`imb-kanban-columns ${compactDockMode ? 'is-compact' : ''}`}>
          {ALL_FLOW_LANES.map((lane) => {
            const items = tickets.filter((t) => t.lane === lane)
            const meta = LANE_TITLES[lane]
            return (
              <div key={lane} className="imb-kanban-col">
                <div className="imb-kanban-col-head">
                  <span>
                    {meta.icon} {meta.title}
                  </span>
                  <span className="imb-count-pill">{items.length}</span>
                </div>
                <div className="imb-kanban-cards">
                  {items.map((tk) => {
                    const acc = adaptAccent(theme, tk.agentAccent)
                    const isP0 = tk.priority === 'P0' && tk.lane !== 'merged-done'
                    return (
                      <div
                        key={tk.ticketKey}
                        className={`imb-kanban-card ${tk.isFocused ? 'is-focused' : ''} ${isP0 ? 'is-p0' : ''}`}
                        style={{
                          borderColor: isP0
                            ? rgbCss(gold, 0.85)
                            : tk.isFocused
                              ? rgbCss(acc, 0.85)
                              : undefined,
                        }}
                        onClick={() => dispatch({ kind: 'focus-agent', index: tk.nodeIdx })}
                        onDoubleClick={() => {
                          dispatch({ kind: 'focus-agent', index: tk.nodeIdx })
                          dispatch({ kind: 'toggle-zoom' })
                        }}
                      >
                        <div className="imb-kc-row1">
                          <span className="imb-kc-key">{tk.ticketKey}</span>
                          <span
                            className="imb-kc-pri"
                            style={{
                              background:
                                tk.priority === 'P0'
                                  ? rgbCss(gold)
                                  : rgbCss(acc, theme.isLight ? 0.14 : 0.2),
                              color: tk.priority === 'P0' ? rgbCss(pillFgOn(gold)) : rgbCss(acc),
                            }}
                          >
                            {tk.priorityBadge}
                          </span>
                          <span className="imb-kc-sp">{tk.storyPoints} SP</span>
                        </div>
                        <div className="imb-kc-artifact">{tk.shortArtifact}</div>
                        <div className="imb-kc-row2">
                          <span className="imb-kc-assignee">
                            <span style={{ color: rgbCss(acc) }}>{tk.agentGlyph}</span> #{String(tk.slotId).padStart(2, '0')}{' '}
                            {tk.assigneeHandle}
                          </span>
                          <span className="imb-kc-mod">{modalityBadge(tk.modality)}</span>
                        </div>
                        {tk.blockerTicketKey && tk.blockerNodeIdx !== null && (
                          <button
                            type="button"
                            className="imb-kc-blocker"
                            onClick={(e) => {
                              e.stopPropagation()
                              dispatch({ kind: 'focus-agent', index: tk.blockerNodeIdx! })
                            }}
                          >
                            ← BLOCKED BY {tk.blockerTicketKey}
                          </button>
                        )}
                        <div className="imb-kc-bar">
                          <div
                            className="imb-kc-bar-fill"
                            style={{
                              width: `${Math.round(tk.flowReach * 100)}%`,
                              background: isP0 ? rgbCss(gold) : rgbCss(acc),
                            }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="imb-bottom-swarm">
        <TiledAgentSwarm
          nodes={snapshot.nodes}
          repoName={snapshot.mission.repoName}
          branch={snapshot.mission.branch}
          layout={layout}
          layoutSeed={layoutSeed}
          theme={theme}
          animPhase={snapshot.animPhase}
          aspectRatio={compactDockMode ? 0.9 : 2.3}
          dispatch={dispatch}
        />
      </div>
    </div>
  )
}

// ─── 4. Jira Sprint Issue & Blocker Matrix (`jira` [`i`]) ───

function JiraMatrixStage({
  layout,
  layoutSeed,
  snapshot,
  theme,
  compactDockMode,
  jiraFilter,
  jiraSearch,
  dispatch,
}: {
  readonly layout: LayoutStrategyId
  readonly layoutSeed: number
  readonly snapshot: CollabSnapshot
  readonly theme: ThemePalette
  readonly compactDockMode: boolean
  readonly jiraFilter: JiraFilterMode
  readonly jiraSearch: string
  readonly dispatch: (action: TheaterAction) => void
}): ReactNode {
  const allTickets = projectTaskTickets(snapshot)
  const q = jiraSearch.trim().toLowerCase()
  const filtered = allTickets.filter((tk) => {
    if (jiraFilter === 'p0' && tk.priority !== 'P0') return false
    if (jiraFilter === 'active' && tk.lane !== 'in-progress' && tk.lane !== 'verifying-handoff') return false
    if (jiraFilter === 'blocked' && tk.lane !== 'blocked') return false
    if (jiraFilter === 'done' && tk.lane !== 'merged-done') return false
    if (q) {
      return (
        tk.ticketKey.toLowerCase().includes(q)
        || tk.assigneeHandle.toLowerCase().includes(q)
        || tk.shortArtifact.toLowerCase().includes(q)
        || tk.agentCli.toLowerCase().includes(q)
        || tk.gateLabel.toLowerCase().includes(q)
      )
    }
    return true
  })

  const gold = keyGateFg(theme)
  const syncCol = syncFg(theme)

  return (
    <div className="imb-topdeck-stage">
      <div className="imb-jira-deck">
        <div className="imb-jira-toolbar">
          <div className="imb-jira-filters">
            <span className="imb-lens-pill">[JIRA / LINEAR]</span>
            {(
              [
                ['all', `All (${allTickets.length})`],
                ['p0', 'P0 Key Gates ★'],
                ['active', 'Active'],
                ['blocked', 'Blocked'],
                ['done', 'Locked ✓'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`imb-filter-chip ${jiraFilter === id ? 'is-active' : ''}`}
                onClick={() => dispatch({ kind: 'set-jira-filter', filter: id })}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            type="search"
            className="imb-jira-search"
            placeholder="Filter issue key, @handle, CLI, artifact..."
            value={jiraSearch}
            onChange={(e) => dispatch({ kind: 'set-jira-search', query: e.target.value })}
          />
        </div>

        <div className="imb-jira-table-scroll">
          <table className="imb-jira-table">
            <thead>
              <tr>
                <th>KEY</th>
                <th>PRI</th>
                <th>GATE</th>
                <th>MOD</th>
                <th>ASSIGNEE</th>
                <th>DELIVERABLE</th>
                <th>TELEMETRY</th>
                <th>CAUSAL DEPENDENCY</th>
                <th>FILAMENT</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((tk) => {
                const acc = adaptAccent(theme, tk.agentAccent)
                const isP0 = tk.priority === 'P0' && tk.lane !== 'merged-done'
                return (
                  <tr
                    key={tk.ticketKey}
                    className={`${tk.isFocused ? 'is-focused' : ''} ${isP0 ? 'is-p0' : ''}`}
                    onClick={() => dispatch({ kind: 'focus-agent', index: tk.nodeIdx })}
                    onDoubleClick={() => {
                      dispatch({ kind: 'focus-agent', index: tk.nodeIdx })
                      dispatch({ kind: 'toggle-zoom' })
                    }}
                  >
                    <td className="imb-td-mono">{tk.ticketKey}</td>
                    <td>
                      <span
                        className="imb-kc-pri"
                        style={{
                          background: tk.priority === 'P0' ? rgbCss(gold) : rgbCss(acc, 0.16),
                          color: tk.priority === 'P0' ? rgbCss(pillFgOn(gold)) : rgbCss(acc),
                        }}
                      >
                        {tk.priorityBadge}
                      </span>
                    </td>
                    <td className="imb-td-mono">{tk.gateLabel}</td>
                    <td>
                      <span className="imb-kc-mod">
                        {modalityIcon(tk.modality)} {modalityBadge(tk.modality)}
                      </span>
                    </td>
                    <td>
                      <span style={{ color: rgbCss(acc), fontWeight: 600 }}>
                        {tk.agentGlyph} #{String(tk.slotId).padStart(2, '0')} {tk.assigneeHandle}
                      </span>
                    </td>
                    <td className="imb-td-mono">{tk.shortArtifact}</td>
                    <td className="imb-td-mono">{telemetryCompactBadge(tk.telemetry)}</td>
                    <td>
                      {tk.blockerTicketKey && tk.blockerNodeIdx !== null ? (
                        <button
                          type="button"
                          className="imb-kc-blocker"
                          onClick={(e) => {
                            e.stopPropagation()
                            dispatch({ kind: 'focus-agent', index: tk.blockerNodeIdx! })
                          }}
                        >
                          {tk.isSprinting ? `↯ SYNC ${tk.blockerTicketKey}` : `◷ BLOCKED BY ${tk.blockerTicketKey}`}
                        </button>
                      ) : tk.downstreamDependents > 0 && tk.lane !== 'merged-done' ? (
                        <span style={{ color: rgbCss(gold), fontWeight: 600 }}>
                          ★ UNLOCKS {tk.downstreamDependents} DOWNSTREAM
                        </span>
                      ) : tk.lane === 'merged-done' ? (
                        <span style={{ color: rgbCss(theme.ok) }}>✓ LOCKED</span>
                      ) : (
                        <span className="imb-dim">→ MAINLINE</span>
                      )}
                    </td>
                    <td>
                      <div className="imb-jira-prog">
                        <div className="imb-jira-prog-track">
                          <div
                            className="imb-jira-prog-fill"
                            style={{
                              width: `${Math.round(tk.flowReach * 100)}%`,
                              background: tk.isSprinting
                                ? rgbCss(syncCol)
                                : isP0
                                  ? rgbCss(gold)
                                  : tk.lane === 'merged-done'
                                    ? rgbCss(theme.ok)
                                    : rgbCss(acc),
                            }}
                          />
                        </div>
                        <span className="imb-td-mono">{Math.round(tk.flowReach * 100)}%</span>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="imb-bottom-swarm">
        <TiledAgentSwarm
          nodes={snapshot.nodes}
          repoName={snapshot.mission.repoName}
          branch={snapshot.mission.branch}
          layout={layout}
          layoutSeed={layoutSeed}
          theme={theme}
          animPhase={snapshot.animPhase}
          aspectRatio={compactDockMode ? 0.9 : 2.3}
          dispatch={dispatch}
        />
      </div>
    </div>
  )
}

// ─── 5. Multi-Modal Typed-Port Workflow Pipeline (`workflow` [`f`]) ───

function WorkflowPipelineStage({
  layout,
  layoutSeed,
  snapshot,
  theme,
  compactDockMode,
  dispatch,
}: {
  readonly layout: LayoutStrategyId
  readonly layoutSeed: number
  readonly snapshot: CollabSnapshot
  readonly theme: ThemePalette
  readonly compactDockMode: boolean
  readonly dispatch: (action: TheaterAction) => void
}): ReactNode {
  const columns = projectWorkflowColumns(snapshot)
  const gold = keyGateFg(theme)
  const syncCol = syncFg(theme)

  return (
    <div className="imb-topdeck-stage">
      <div className="imb-workflow-deck">
        <div className="imb-workflow-header">
          <span className="imb-lens-pill">[WORKFLOW / DATAFLOW]</span>
          <strong>Typed Multi-Modal Port Pipeline</strong>
          <span className="imb-dim">
            · {snapshot.mission.kind === 'multimodal-studio' ? 'TEXT → IMG → VID/AUD → CODE → MAIN SINK' : 'SPEC → CORE → API/SDK → UI+QA → MAIN SINK'}
          </span>
        </div>

        <div className="imb-workflow-scroll">
          {columns.map((col) => {
            const stCol = stageColorThemed(col.stage, theme)
            return (
              <div key={col.depthIdx} className="imb-wf-stage-group">
                <div className="imb-wf-column">
                  <div className="imb-wf-col-title" style={{ borderColor: rgbCss(stCol, 0.5), color: rgbCss(stCol) }}>
                    {col.gateHeader}
                  </div>
                  <div className="imb-wf-nodes">
                    {col.nodes.map((wn) => {
                      const acc = adaptAccent(theme, wn.accent)
                      return (
                        <div
                          key={wn.ticketKey}
                          className={`imb-wf-node ${wn.isFocused ? 'is-focused' : ''} ${wn.isKeyGate ? 'is-key' : ''}`}
                          style={{
                            borderColor: wn.isKeyGate
                              ? rgbCss(gold, 0.9)
                              : wn.isFocused
                                ? rgbCss(acc, 0.9)
                                : undefined,
                          }}
                          onClick={() => dispatch({ kind: 'focus-agent', index: wn.nodeIdx })}
                          onDoubleClick={() => {
                            dispatch({ kind: 'focus-agent', index: wn.nodeIdx })
                            dispatch({ kind: 'toggle-zoom' })
                          }}
                        >
                          <div className="imb-wf-node-head">
                            <span style={{ color: wn.isKeyGate ? rgbCss(gold) : rgbCss(acc), fontWeight: 700 }}>
                              {wn.isKeyGate ? '★ ' : ''}
                              {wn.glyph} #{String(wn.slotId).padStart(2, '0')} {wn.handle}
                            </span>
                            <span className="imb-wf-cli">{wn.cliCmd}</span>
                          </div>

                          <div className="imb-wf-ports">
                            <div className="imb-wf-port is-in">
                              <span className="imb-socket-dot" />
                              {wn.inputPort ? (
                                <span>
                                  IN:{modalityBadge(wn.inputPort.modality)} ({wn.inputPort.upstreamHandle})
                                </span>
                              ) : (
                                <span className="imb-dim">SOURCE</span>
                              )}
                            </div>

                            <div className="imb-wf-port is-out">
                              <span>
                                OUT:{modalityBadge(wn.outputModality)} · {telemetryCompactBadge(wn.telemetry)}
                              </span>
                              <span className="imb-socket-dot" style={{ background: rgbCss(stCol) }} />
                            </div>
                          </div>

                          <div className="imb-wf-artifact">{wn.outputArtifact}</div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Animated Inter-Stage SVG Bezier Pipe */}
                <WorkflowPipeConnector pipe={col.columnPipe} color={stCol} gold={gold} syncCol={syncCol} phase={snapshot.animPhase} />
              </div>
            )
          })}

          {/* Terminal Sacred Mainline Output Sink */}
          <div className="imb-wf-sink" style={{ borderColor: rgbCss(gold, 0.7) }}>
            <div className="imb-wf-sink-diamond" style={{ color: rgbCss(gold) }}>❖</div>
            <div className="imb-wf-sink-title">MAIN SINK</div>
            <div className="imb-dim">{snapshot.commitsLanded} commits</div>
            <div className="imb-dim">{snapshot.testsPassed} tests ✓</div>
          </div>
        </div>
      </div>

      <div className="imb-bottom-swarm">
        <TiledAgentSwarm
          nodes={snapshot.nodes}
          repoName={snapshot.mission.repoName}
          branch={snapshot.mission.branch}
          layout={layout}
          layoutSeed={layoutSeed}
          theme={theme}
          animPhase={snapshot.animPhase}
          aspectRatio={compactDockMode ? 0.9 : 2.3}
          dispatch={dispatch}
        />
      </div>
    </div>
  )
}

function WorkflowPipeConnector({
  pipe,
  color,
  gold,
  syncCol,
  phase,
}: {
  readonly pipe: EdgeFlowState
  readonly color: readonly [number, number, number]
  readonly gold: readonly [number, number, number]
  readonly syncCol: readonly [number, number, number]
  readonly phase: number
}): ReactNode {
  const reach =
    pipe.kind === 'locked'
      ? 1
      : pipe.kind === 'growing' || pipe.kind === 'sprinting'
        ? pipe.reach
        : 0
  const strokeCol =
    pipe.kind === 'sprinting'
      ? rgbCss(syncCol)
      : pipe.kind === 'growing' && pipe.isKeyGate
        ? rgbCss(gold)
        : rgbCss(color)

  return (
    <div className="imb-wf-pipe" aria-hidden="true">
      <svg width="46" height="54" viewBox="0 0 46 54">
        <path
          d="M 2 27 C 18 27, 28 27, 42 27"
          stroke="currentColor"
          strokeOpacity="0.24"
          strokeWidth="1.6"
          strokeDasharray="3 4"
          fill="none"
        />
        {reach > 0.01 && (
          <path
            d={`M 2 27 L ${2 + 40 * reach} 27`}
            stroke={strokeCol}
            strokeWidth={pipe.kind === 'sprinting' ? 3 : 2.2}
            strokeLinecap="round"
            fill="none"
          />
        )}
        {pipe.kind === 'sprinting' && (
          <circle cx={2 + 40 * reach} cy="27" r={4 + Math.sin(phase * 4)} fill={rgbCss(syncCol)} />
        )}
        <polygon points="44,27 38,23.5 38,30.5" fill={reach >= 0.99 ? strokeCol : 'currentColor'} fillOpacity={reach >= 0.99 ? 0.95 : 0.3} />
      </svg>
    </div>
  )
}

// ─── 6. Right-Docked Chrono-Ledger (`dock`) ───

function RightDockStage({
  layout,
  layoutSeed,
  snapshot,
  theme,
  compactDockMode,
  dispatch,
}: {
  readonly layout: LayoutStrategyId
  readonly layoutSeed: number
  readonly snapshot: CollabSnapshot
  readonly theme: ThemePalette
  readonly compactDockMode: boolean
  readonly dispatch: (action: TheaterAction) => void
}): ReactNode {
  return (
    <div className={`imb-dock-stage ${compactDockMode ? 'is-compact' : ''}`}>
      <div className="imb-dock-main">
        <TiledAgentSwarm
          nodes={snapshot.nodes}
          repoName={snapshot.mission.repoName}
          branch={snapshot.mission.branch}
          layout={layout}
          layoutSeed={layoutSeed}
          theme={theme}
          animPhase={snapshot.animPhase}
          aspectRatio={compactDockMode ? 0.9 : 1.45}
          dispatch={dispatch}
        />
      </div>
      <aside className="imb-dock-rail">
        <div className="imb-dock-loom">
          <LoomVectorCanvas
            mode="spine"
            snapshot={snapshot}
            theme={theme}
            singleSideLeftOnly={true}
            onSelectNode={(idx) => dispatch({ kind: 'focus-agent', index: idx })}
            onDoubleClickNode={(idx) => {
              dispatch({ kind: 'focus-agent', index: idx })
              dispatch({ kind: 'toggle-zoom' })
            }}
          />
        </div>
        <CausalGateMatrixCard snapshot={snapshot} theme={theme} />
        <CausalChronicleCard snapshot={snapshot} theme={theme} compact={false} />
      </aside>
    </div>
  )
}

// ─── Shared HUD Sub-Cards: 5-Gate Matrix & Trigger Chronicle ───

export function CausalGateMatrixCard({
  snapshot,
  theme,
}: {
  readonly snapshot: CollabSnapshot
  readonly theme: ThemePalette
}): ReactNode {
  const gold = keyGateFg(theme)
  const syncCol = syncFg(theme)

  return (
    <div className="imb-hud-card">
      <div className="imb-hud-card-title">◈ TVA 5-GATE NEXUS MATRIX</div>
      <div className="imb-gate-rows">
        {snapshot.gates
          .filter((g) => g.status.kind !== 'absent')
          .map((g) => {
            const stCol = stageColorThemed(g.stage, theme)
            let statusText = ''
            let statusColor = rgbCss(theme.fgMuted)
            let mark = '·'
            if (g.status.kind === 'locked-done') {
              mark = '✓'
              statusText = `LOCKED (${g.workerCount})`
              statusColor = rgbCss(theme.ok)
            } else if (g.status.kind === 'active-gate') {
              mark = '★'
              statusText = g.waitingDownstream > 0 ? `ACTIVE → ${g.waitingDownstream} wait` : 'ACTIVE → main'
              statusColor = rgbCss(gold)
            } else if (g.status.kind === 'unlocking-in-flight') {
              mark = '↯'
              statusText = `SPRINT → wake ${g.workerCount}`
              statusColor = rgbCss(syncCol)
            } else if (g.status.kind === 'tail-finishing') {
              mark = '●'
              statusText = 'SYNCING'
              statusColor = rgbCss(theme.ok)
            } else if (g.status.kind === 'blocked-on') {
              mark = '◷'
              statusText = `WAIT ${g.status.parentGate} (${g.workerCount}ag)`
              statusColor = rgbCss(theme.fgDim)
            }
            return (
              <div key={g.gateLabel} className="imb-gate-row">
                <span className="imb-gate-mark" style={{ color: statusColor }}>{mark}</span>
                <span className="imb-gate-id" style={{ color: rgbCss(stCol) }}>
                  {g.gateLabel} {stageShortName(g.stage)}
                </span>
                <span className="imb-gate-lead">
                  {g.leadSlot !== null ? `#${String(g.leadSlot).padStart(2, '0')} ${g.leadHandle}` : '-'}
                </span>
                <span className="imb-gate-status" style={{ color: statusColor }}>{statusText}</span>
              </div>
            )
          })}
      </div>
    </div>
  )
}

export function CausalChronicleCard({
  snapshot,
  theme,
  compact,
}: {
  readonly snapshot: CollabSnapshot
  readonly theme: ThemePalette
  readonly compact: boolean
}): ReactNode {
  const gold = keyGateFg(theme)
  const syncCol = syncFg(theme)
  const recentTriggers = [...snapshot.triggers].reverse().slice(0, compact ? 1 : 2)
  const latestBundle = snapshot.bundles[snapshot.bundles.length - 1]

  return (
    <div className="imb-hud-card">
      <div className="imb-hud-card-title" style={{ color: rgbCss(gold) }}>
        ◈ NEXUS TRIGGER & SACRED TIMELINE CHRONICLE
      </div>
      <div className="imb-chronicle-list">
        {snapshot.inFlight.slice(0, 2).map((pkt) => (
          <div key={pkt.seq} className="imb-chronicle-item is-flight">
            <span style={{ color: rgbCss(syncCol), fontWeight: 700 }}>↯ {pkt.gateLabel}</span>
            <span>
              #{String(pkt.fromSlot).padStart(2, '0')} {pkt.fromHandle} ══✦══▶ wake #{String(pkt.toSlot).padStart(2, '0')}{' '}
              {pkt.toHandle}
            </span>
          </div>
        ))}
        {recentTriggers.map((trig, idx) => (
          <div key={idx} className="imb-chronicle-item">
            <span style={{ color: rgbCss(gold), fontWeight: 700 }}>
              ★ [{trig.gateLabel} → WOKE {trig.targets.length}]
            </span>
            <span>
              #{String(trig.fromSlot).padStart(2, '0')} {trig.fromHandle} ({trig.artifact})
            </span>
          </div>
        ))}
        {latestBundle && (
          <div className="imb-chronicle-item is-bundle">
            <span style={{ color: rgbCss(syncCol), fontWeight: 700 }}>[{latestBundle.commitHash}]</span>
            <span>
              wave #{latestBundle.weaveId} → main (+{latestBundle.testsDelta}✓) · {latestBundle.title}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
