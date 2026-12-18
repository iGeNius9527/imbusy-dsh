import { describe, expect, it } from 'vitest'
import {
  adaptAccent,
  ALL_CONCRETE_THEMES,
  ALL_PERSONAS,
  applyWorkspaceDisguise,
  AsymptoticProgress,
  BUILTIN_COLLAB_VIEWS,
  builtinMissions,
  captureCollabSnapshot,
  CODE_PERSONA_COUNT,
  computeBsp,
  computeGrid,
  computeSpotlight,
  FastRng,
  findPersonaIndex,
  findSpatialNeighbor,
  HARD_MAX_AGENTS,
  luminance,
  MAX_CONVERGENCE_BUNDLES,
  MAX_HANDOFF_HISTORY,
  MAX_SCROLLBACK_ROWS,
  MAX_TRIGGER_LOGS,
  mix32,
  normalizeCustomMission,
  projectTaskTickets,
  projectWorkflowColumns,
  resolveThemePalette,
  Simulation,
  SprintDag,
  tokenizeCodeLine,
  WIRE_CEILING,
} from '../src/core/index.ts'

describe('FastRng & mix32', () => {
  it('produces deterministic, bounded pseudo-random sequences', () => {
    const a = FastRng.fromSeed(0x1234abcd)
    const b = FastRng.fromSeed(0x1234abcd)
    for (let i = 0; i < 64; i += 1) {
      expect(a.nextU32()).toBe(b.nextU32())
    }
    expect(mix32(0, 1, 8)).not.toBe(0)

    for (let i = 0; i < 100; i += 1) {
      const v = a.rangeInclusive(3, 9)
      expect(v).toBeGreaterThanOrEqual(3)
      expect(v).toBeLessThanOrEqual(9)
    }
  })
})

describe('AsymptoticProgress (Zeno filament curve)', () => {
  it('progresses monotonically while strictly staying below WIRE_CEILING (0.85) before completion', () => {
    const prog = new AsymptoticProgress(1.37)
    let prev = prog.value()
    expect(prev).toBe(0)

    // Even over 120 simulated seconds of active work, wire never reaches 1.0 prematurely
    for (let step = 0; step < 2400; step += 1) {
      const reached = prog.tick(50, 1.2, 0.75)
      expect(reached).toBe(false)
      const cur = prog.value()
      expect(cur).toBeGreaterThanOrEqual(prev)
      expect(cur).toBeLessThan(WIRE_CEILING)
      expect(prog.pct()).toBeLessThanOrEqual(84)
      prev = cur
    }
    expect(prog.value()).toBeGreaterThan(0.8)
    expect(prog.isDone()).toBe(false)
  })

  it('executes rapid post-completion sprint from current tip to 1.0 within ~550ms', () => {
    const prog = AsymptoticProgress.withInitialPos(0.9, 0.62)
    expect(prog.value()).toBeCloseTo(0.62, 2)

    prog.beginFinishSnap()
    expect(prog.isFinishing()).toBe(true)

    let touched = false
    let elapsedMs = 0
    while (!touched && elapsedMs < 1000) {
      touched = prog.tick(16, 1.0, 1.0)
      elapsedMs += 16
    }

    expect(touched).toBe(true)
    expect(elapsedMs).toBeLessThanOrEqual(550)
    expect(prog.value()).toBe(1)
    expect(prog.pct()).toBe(100)
    expect(prog.isDone()).toBe(true)
  })
})

describe('SprintDag & 5-Wave Causal Simulation', () => {
  it('splits 2 agents sharing a stage into sequential G1 -> G2 waves so causality is always observable', () => {
    const dag = SprintDag.build([0, 0])
    expect(dag.waves.length).toBe(2)
    expect(dag.waves[0]?.gateShort).toBe('G1')
    expect(dag.waves[1]?.gateShort).toBe('G2')
  })

  it('groups G4:UI and G5:QA into a parallel sibling wave triggered simultaneously by G3:API (1 -> Many fan-out)', () => {
    const sim = new Simulation({ seed: 42, initialCount: 10 })
    const g4Idx = sim.dag.waves.findIndex((w) => w.stage === 3)
    const g5Idx = sim.dag.waves.findIndex((w) => w.stage === 4)
    expect(g4Idx).toBeGreaterThanOrEqual(0)
    expect(g5Idx).toBeGreaterThanOrEqual(0)
    expect(sim.dag.areParallelSiblingWaves(g4Idx, g5Idx)).toBe(true)

    // Pre-warmed mid-sprint Frame-0 invariant: Wave 0 done, Wave 1 active, downstream waves waiting
    const w0Worker = sim.workers[sim.dag.waves[0]!.memberIndices[0]!]!
    const activeWorker = sim.workers[sim.dag.waves[sim.dag.activeWaveIdx]!.memberIndices[0]!]!
    const g4Worker = sim.workers[sim.dag.waves[g4Idx]!.memberIndices[0]!]!

    expect(w0Worker.dagState.kind).toBe('gate-done')
    expect(activeWorker.dagState.kind).toBe('active')
    expect(g4Worker.dagState.kind).toBe('waiting')
    expect(sim.bus.triggers.length).toBeGreaterThanOrEqual(1)
  })

  it('advances across multiple full waves with flying packet handoffs, Sacred Mainline convergence, and O(1) bounded memory', () => {
    const sim = new Simulation({ seed: 2026, initialCount: 8 })
    const initialSprint = sim.bus.sprintNumber
    const initialWeaveId = sim.bus.bundles[sim.bus.bundles.length - 1]?.weaveId ?? 0
    let sawInFlight = false
    let sawUnlocking = false

    // Run ~600 simulated seconds to traverse 5+ full 5-wave mainline convergences & sprint rollover
    for (let tick = 0; tick < 4000; tick += 1) {
      sim.tick(150)
      if (sim.bus.inFlight.length > 0) sawInFlight = true
      if (sim.workers.some((w) => w.dagState.kind === 'unlocking')) sawUnlocking = true

      // Enforce O(1) ring bounds on every worker and synergy bus collection
      for (const w of sim.workers) {
        expect(w.rows.length).toBeLessThanOrEqual(MAX_SCROLLBACK_ROWS)
      }
      expect(sim.bus.handoffs.length).toBeLessThanOrEqual(MAX_HANDOFF_HISTORY)
      expect(sim.bus.triggers.length).toBeLessThanOrEqual(MAX_TRIGGER_LOGS)
      expect(sim.bus.bundles.length).toBeLessThanOrEqual(MAX_CONVERGENCE_BUNDLES)
    }

    const latestWeaveId = sim.bus.bundles[sim.bus.bundles.length - 1]?.weaveId ?? 0
    expect(sawInFlight).toBe(true)
    expect(sawUnlocking).toBe(true)
    expect(latestWeaveId).toBeGreaterThan(initialWeaveId + 4)
    expect(sim.bus.sprintNumber).toBeGreaterThan(initialSprint)
    expect(sim.bus.bundles.length).toBeGreaterThanOrEqual(1)
  })

  it('scales cleanly from 1 solo agent up to HARD_MAX_AGENTS (24)', () => {
    for (const count of [1, 2, 5, 10, 16, HARD_MAX_AGENTS]) {
      const sim = new Simulation({ seed: 77 + count, initialCount: count })
      expect(sim.workers.length).toBe(count)
      sim.tick(180)
      const snap = captureCollabSnapshot(sim, 0)
      expect(snap.nodes.length).toBe(count)
    }
  })
})

describe('17 Personas, Multi-Modal Studio Missions & Workspace Disguise', () => {
  it('includes DeepSeek Harness native persona plus 12 Coding CLIs and 4 Multi-Modal Studio personas', () => {
    expect(ALL_PERSONAS.length).toBe(17)
    expect(CODE_PERSONA_COUNT).toBe(13)
    expect(findPersonaIndex('dsh')).toBeDefined()
    expect(findPersonaIndex('claude')).toBeDefined()
    expect(findPersonaIndex('codex')).toBeDefined()
    expect(findPersonaIndex('scribe')).toBeDefined()
    expect(findPersonaIndex('fluxlab')).toBeDefined()
    expect(findPersonaIndex('kinocut')).toBeDefined()
    expect(findPersonaIndex('stemforge')).toBeDefined()
  })

  it('activates all 5 modalities (text, image, video, audio, code) on Multi-Modal Studio missions', () => {
    const missions = builtinMissions()
    const studioIdx = missions.findIndex((m) => m.kind === 'multimodal-studio')
    expect(studioIdx).toBeGreaterThanOrEqual(0)

    const sim = new Simulation({ seed: 99, initialCount: 10, missions, missionIdx: studioIdx })
    sim.tick(350)
    const snap = captureCollabSnapshot(sim, 0)
    const modalities = new Set(snap.nodes.map((n) => n.modality))

    expect(modalities.has('text')).toBe(true)
    expect(modalities.has('image')).toBe(true)
    expect(modalities.has('video')).toBe(true)
    expect(modalities.has('audio')).toBe(true)
    expect(modalities.has('code')).toBe(true)
  })

  it('normalizes custom missions and applies local workspace Git repo disguise', () => {
    const custom = normalizeCustomMission({
      id: 'acme-harness',
      kind: 'engineering',
      ticketPrefix: 'acm',
      company: 'AcmeAI',
      repoName: 'legacy-repo',
      branch: 'main',
      sprintGoal: 'Ship zero-copy RPC multiplexer',
      milestones: ['Lock wire protocol'],
      artifacts: ['src/rpc.ts'],
    })
    expect(custom.id).toBe('acme-harness')
    expect(custom.ticketPrefix).toBe('ACM')

    const disguised = applyWorkspaceDisguise([custom], 'imbusy-dsh', 'feat/hd-loom')
    expect(disguised[0]?.repoName).toBe('imbusy-dsh')
    expect(disguised[0]?.branch).toBe('feat/hd-loom')
  })
})

describe('Unified Collaboration Bus & 7 View Projections', () => {
  it('exposes 7 collaboration boards and projects Jira tickets & workflow pipes', () => {
    expect(BUILTIN_COLLAB_VIEWS.length).toBe(7)
    const perspectives = new Set(BUILTIN_COLLAB_VIEWS.map((v) => v.perspective))
    expect(perspectives.size).toBeGreaterThanOrEqual(3)

    const sim = new Simulation({ seed: 314, initialCount: 10 })
    const snap = captureCollabSnapshot(sim, 2)
    const tickets = projectTaskTickets(snap)
    const columns = projectWorkflowColumns(snap)

    expect(tickets.length).toBe(10)
    expect(tickets.some((t) => t.ticketKey.startsWith(snap.mission.ticketPrefix))).toBe(true)
    expect(tickets.some((t) => t.priority === 'P0')).toBe(true)
    expect(columns.length).toBe(snap.numDepths)
    expect(columns.length).toBe(4) // Depth 0: G1, Depth 1: G2, Depth 2: G3, Depth 3: [G4:UI + G5:QA] parallel fan-out
    expect(columns.every((col) => col.nodes.length >= 1)).toBe(true)
  })
})

describe('Tiling Layouts, Dual-Polarity Themes & Lexical Tokenizer', () => {
  it('computes non-empty positive viewport tiles across bsp, grid, and spotlight for 1..24 panes', () => {
    const bounds = { x: 0, y: 0, w: 1440, h: 900 }
    for (let n = 1; n <= 24; n += 1) {
      for (const fn of [
        () => computeBsp(bounds, n, 12345),
        () => computeGrid(bounds, n),
        () => computeSpotlight(bounds, n, n - 1),
      ]) {
        const rects = fn()
        expect(rects.length).toBe(n)
        for (const r of rects) {
          expect(r.w).toBeGreaterThan(0)
          expect(r.h).toBeGreaterThan(0)
          expect(r.x).toBeGreaterThanOrEqual(0)
          expect(r.y).toBeGreaterThanOrEqual(0)
        }
      }
    }

    const gridRects = computeGrid(bounds, 4)
    expect(findSpatialNeighbor(gridRects, 0, 'right')).toBe(1)
    expect(findSpatialNeighbor(gridRects, 0, 'down')).toBe(2)
  })

  it('resolves all 9 themes including dsh-auto and darkens bright neon accents on Light themes for WCAG readability', () => {
    expect(ALL_CONCRETE_THEMES.length).toBe(8)
    const autoDark = resolveThemePalette('dsh-auto', 'dark')
    const autoLight = resolveThemePalette('dsh-auto', 'light')
    expect(autoDark.isLight).toBe(false)
    expect(autoLight.isLight).toBe(true)

    const neonCyan: readonly [number, number, number] = [110, 240, 255]
    expect(adaptAccent(autoDark, neonCyan)).toEqual(neonCyan)
    const inkOnPaper = adaptAccent(autoLight, neonCyan)
    expect(luminance(inkOnPaper)).toBeLessThanOrEqual(112)
  })

  it('tokenizes diff additions/deletions, comments, strings, keywords, types, and numbers in a single pass', () => {
    const addLine = tokenizeCodeLine(
      '+  pub async fn commit_batch(limit: usize) -> Result<u64> { // fast path',
      'rust',
    )
    expect(addLine.diffKind).toBe('add')
    const roles = new Set(addLine.spans.map((s) => s.role))
    expect(roles.has('keyword')).toBe(true)
    expect(roles.has('type')).toBe(true)
    expect(roles.has('comment')).toBe(true)

    const delLine = tokenizeCodeLine('-  const msg = "legacy_lock";', 'typescript')
    expect(delLine.diffKind).toBe('del')
    expect(delLine.spans.some((s) => s.role === 'string')).toBe(true)
  })
})
