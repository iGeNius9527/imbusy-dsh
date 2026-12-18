import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context, Service } from '@deepseek-ai/cordis'
import { describe, expect, it } from 'vitest'
import * as imbusyPlugin from '../src/index.ts'
import { detectWorkspaceRepo } from '../src/host/workspace-git.ts'
import { RPC_CHANNEL, RPC_DISPATCH, RPC_GET_STATE, type HostBridgeSnapshot } from '../src/types.ts'

// Enforced JSON Schema keywords permitted by DeepSeek Harness `dsh-tools/src/json-schema.ts`
const DSH_ALLOWED_SCHEMA_KEYS = new Set([
  'type',
  'oneOf',
  'properties',
  'required',
  'additionalProperties',
  'items',
  'enum',
  'const',
  'description',
  'title',
  'default',
  'examples',
])

function assertDshAllowedJsonSchema(node: unknown, path = '$'): void {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return
  const rec = node as Record<string, unknown>
  for (const [k, v] of Object.entries(rec)) {
    expect(DSH_ALLOWED_SCHEMA_KEYS.has(k), `Disallowed JSON Schema keyword "${k}" at ${path}`).toBe(true)
    if (k === 'properties' && v && typeof v === 'object') {
      for (const [propName, propSchema] of Object.entries(v as Record<string, unknown>)) {
        assertDshAllowedJsonSchema(propSchema, `${path}.properties.${propName}`)
      }
    } else if (k === 'items') {
      assertDshAllowedJsonSchema(v, `${path}.items`)
    } else if (k === 'oneOf' && Array.isArray(v)) {
      v.forEach((entry, idx) => assertDshAllowedJsonSchema(entry, `${path}.oneOf[${idx}]`))
    }
  }
}

describe('detectWorkspaceRepo', () => {
  it('extracts repository directory name and symbolic branch without spawning git subprocesses', () => {
    const root = mkdtempSync(join(tmpdir(), 'imbusy-git-test-'))
    const repoDir = join(root, 'deepseek-kernel')
    mkdirSync(join(repoDir, '.git'), { recursive: true })
    writeFileSync(join(repoDir, '.git', 'HEAD'), 'ref: refs/heads/feat/chrono-loom\n', 'utf8')

    try {
      const detected = detectWorkspaceRepo(repoDir)
      expect(detected.detected).toBe(true)
      expect(detected.repoName).toBe('deepseek-kernel')
      expect(detected.branch).toBe('feat/chrono-loom')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('shortens detached HEAD SHA cleanly', () => {
    const root = mkdtempSync(join(tmpdir(), 'imbusy-git-detached-'))
    const repoDir = join(root, 'aurora-engine')
    mkdirSync(join(repoDir, '.git'), { recursive: true })
    writeFileSync(join(repoDir, '.git', 'HEAD'), 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678\n', 'utf8')

    try {
      const detected = detectWorkspaceRepo(repoDir)
      expect(detected.detected).toBe(true)
      expect(detected.repoName).toBe('aurora-engine')
      expect(detected.branch).toBe('detached@a1b2c3d')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

describe('Cordis Host Plugin (`imbusy-dsh` main entry)', () => {
  it('validates config loudly via Schemastery and rejects out-of-bounds values', () => {
    const parsed = imbusyPlugin.Config({})
    expect(parsed.defaultScene).toBe('rush')
    expect(parsed.defaultTeamSize).toBeUndefined()
    expect(parsed.useWorkspaceRepo).toBe(false)
    expect(() => imbusyPlugin.Config({ defaultTeamSize: 0 })).toThrow()
    expect(() => imbusyPlugin.Config({ defaultTeamSize: 25 })).toThrow()
    expect(parsed.defaultAgents).toBe(10)
    expect(parsed.defaultBoard).toBe('book')
    expect(parsed.defaultTheme).toBe('dsh-auto')

    expect(() => imbusyPlugin.Config({ defaultAgents: 999 })).toThrow()
    expect(() =>
      (imbusyPlugin.Config as unknown as (raw: unknown) => unknown)({
        defaultBoard: 'non-existent-board',
      }),
    ).toThrow()
  })

  it('registers ctx.imbusy, /imbusy command, imbusy_theater tool, and exact connection.fetch routes without touching /api interceptor, and disposes cleanly', async () => {
    const ctx = new Context()

    // Provide mock DSH host services (`commands`, `tools`, `connection`) before mounting `imbusyPlugin`
    const registeredCommands = new Map<
      string,
      { handler: (inv: { rawInput: string; signal: AbortSignal }) => unknown }
    >()
    const registeredTools = new Map<
      string,
      {
        parameters: Record<string, unknown>
        output: {
          schema: Record<string, unknown>
          render: (args: unknown, value: unknown) => { type: string; text: string }[]
        }
        execute: (args: unknown, exec: { signal: AbortSignal }) => Promise<unknown>
      }
    >()
    const fetchRoutes = new Map<
      string,
      {
        path: string
        methods: readonly string[]
        requestBody: string
        fetch: (request: Request) => Promise<Response>
      }
    >()
    let sharedApiInterceptCalled = false

    class MockCommandsService extends Service {
      constructor(c: Context) {
        super(c, 'commands')
      }
      register(def: { name: string; handler: (inv: { rawInput: string; signal: AbortSignal }) => unknown }) {
        registeredCommands.set(def.name, def)
        return () => registeredCommands.delete(def.name)
      }
    }

    class MockToolsService extends Service {
      constructor(c: Context) {
        super(c, 'tools')
      }
      register(def: {
        name: string
        parameters: Record<string, unknown>
        output: {
          schema: Record<string, unknown>
          render: (args: unknown, value: unknown) => { type: string; text: string }[]
        }
        execute: (args: unknown, exec: { signal: AbortSignal }) => Promise<unknown>
      }) {
        registeredTools.set(def.name, def)
        return () => registeredTools.delete(def.name)
      }
    }

    class MockConnectionService extends Service {
      readonly fetch = {
        register: (route: {
          path: string
          methods: readonly string[]
          requestBody: string
          fetch: (request: Request) => Promise<Response>
        }) => {
          fetchRoutes.set(route.path, route)
          return async () => {
            fetchRoutes.delete(route.path)
          }
        },
      }
      readonly rpc = {
        intercept: () => {
          sharedApiInterceptCalled = true
          throw new Error('shared RPC channel "/api" belongs exclusively to dsh-api-gateway')
        },
      }
      constructor(c: Context) {
        super(c, 'connection')
      }
    }

    ctx.plugin(MockCommandsService)
    ctx.plugin(MockToolsService)
    ctx.plugin(MockConnectionService)

    const fiber = ctx.plugin(imbusyPlugin, {
      defaultAgents: 8,
      defaultBoard: 'observatory',
      defaultTheme: 'tokyo-night',
    })

    // Allow Cordis microtask injection callbacks to settle
    await new Promise((r) => setTimeout(r, 20))

    // 1. Verify `ctx.imbusy` service
    expect(ctx.imbusy).toBeDefined()
    const initialSnap = ctx.imbusy.getSnapshot()
    expect(initialSnap.activeState.agentCount).toBe(8)
    expect(initialSnap.activeState.board).toBe('observatory')
    expect(initialSnap.activeState.theme).toBe('tokyo-night')

    // 2. Verify `/tva` & `/imbusy` zero-token slash commands
    const tvaCmd = registeredCommands.get('tva')
    const cmd = registeredCommands.get('imbusy')
    expect(tvaCmd).toBeDefined()
    expect(cmd).toBeDefined()
    const ac = new AbortController()

    const statusRes = (await tvaCmd!.handler({ rawInput: 'status', signal: ac.signal })) as {
      kind: string
      text: string
    }
    expect(statusRes.kind).toBe('success')
    expect(statusRes.text).toContain('TVA')
    expect(statusRes.text).toContain('0 LLM tokens')

    const boardRes = (await cmd!.handler({ rawInput: 'board kanban', signal: ac.signal })) as {
      kind: string
      text: string
    }
    expect(boardRes.kind).toBe('success')
    expect(ctx.imbusy.getSnapshot().activeState.board).toBe('kanban')

    const polarityRes = (await cmd!.handler({ rawInput: 'polarity', signal: ac.signal })) as {
      kind: string
      text: string
    }
    expect(polarityRes.kind).toBe('success')
    expect(ctx.imbusy.getSnapshot().activeState.theme).toBe('light')

    const agentsRes = (await cmd!.handler({ rawInput: 'agents 12', signal: ac.signal })) as {
      kind: string
      text: string
    }
    expect(agentsRes.kind).toBe('success')
    expect(ctx.imbusy.getSnapshot().activeState.agentCount).toBe(12)

    // 3. Verify `imbusy_theater` tool & strict DSH JSON Schema compliance
    const tool = registeredTools.get('imbusy_theater')
    expect(tool).toBeDefined()
    assertDshAllowedJsonSchema(tool!.parameters, 'parameters')
    assertDshAllowedJsonSchema(tool!.output.schema, 'output.schema')

    // Modern commands edit a shared scene. Reading status must not advance the clock.
    const run = async (rawInput: string) =>
      (await cmd!.handler({ rawInput, signal: ac.signal })) as { kind: string; text: string }
    expect((await run('scene software')).kind).toBe('success')
    expect(ctx.imbusy.getSnapshot().desk).toMatchObject({
      scene: 'software',
      mode: 'kanban',
      size: 8,
      classic: false,
    })
    expect((await run('cue changes')).kind).toBe('success')
    const atChanges = ctx.imbusy.getSnapshot().position
    expect(ctx.imbusy.deskFrame().active.name[0]).toBe('程浩')
    expect((await run('status')).text).toContain('补充验收依据')
    expect((await run('mode explore')).kind).toBe('success')
    expect(ctx.imbusy.getSnapshot().position).toEqual(atChanges)
    expect((await run('agents 1')).kind).toBe('success')
    expect((await run('agents 25')).kind).toBe('error')
    expect((await run('cue changes')).kind).toBe('error')
    expect(ctx.imbusy.getSnapshot().position).toEqual({ round: 1, time: 0 })
    expect(ctx.imbusy.getSnapshot().desk).toMatchObject({ size: 1, mode: 'explore' })
    const call = async (args: object) =>
      (await tool!.execute(args, { signal: ac.signal })) as {
        agentCount: number
        headline: string
        board: string
        gates: unknown[]
      }
    expect(await call({ action: 'configure', scene: 'rush', mode: 'explore', agentCount: 1 })).toMatchObject({
      agentCount: 6,
    })
    const big = await call({ action: 'configure', agentCount: 24, paused: true })
    expect(big).toMatchObject({ board: 'explore', missionId: 'rush', agentCount: 144, paused: true })
    expect(big.gates).toHaveLength(6)
    await run('agents 8')
    await run('cue replay')
    const atReplay = ctx.imbusy.getSnapshot().position!
    expect((await run('status')).text).toContain('王涛')
    expect((await call({ action: 'status' })).headline).toContain('reported twice')
    await call({ action: 'step', stepMs: 450 })
    expect(ctx.imbusy.getSnapshot().position!.time).toBe(atReplay.time + 450)
    await run('cue release')
    expect((await run('status')).text).toContain('已通知 1086')
    await run('reroll')
    expect(ctx.imbusy.getSnapshot().position).toEqual({ round: 2, time: 0 })
    await run('resume')
    expect((await run('scene missing')).kind).toBe('error')
    expect(ctx.imbusy.getSnapshot().desk?.scene).toBe('rush')
    expect(() => ctx.imbusy.dispatch({ kind: 'set-desk', config: { size: 1.8 } })).toThrow()
    expect(() => ctx.imbusy.dispatch({ kind: 'seek-desk', position: { round: -2, time: 0 } })).toThrow()
    expect(ctx.imbusy.getSnapshot().recent).toHaveLength(16)

    ctx.imbusy.dispatch({ kind: 'set-desk', config: { scene: 'work', mode: 'kanban', size: 5 } })
    expect((await run('status')).text).toContain('我的工作')
    expect(await call({ action: 'status' })).toMatchObject({ agentCount: 5, missionId: 'work', gates: [] })
    expect((await run('agents 8')).kind).toBe('error')
    expect((await run('cue replay')).kind).toBe('error')
    await run('mode explore')
    expect(ctx.imbusy.getSnapshot().desk).toMatchObject({ scene: 'work', size: 5, mode: 'explore' })
    await call({ action: 'step', stepMs: 500 })
    expect(ctx.imbusy.getSnapshot().position).toEqual({ round: 1, time: 500 })
    await run('reroll')
    expect(ctx.imbusy.getSnapshot().position).toEqual({ round: 2, time: 0 })
    await run('scene software')
    expect(ctx.imbusy.getSnapshot().desk).toMatchObject({ scene: 'software', size: 8, mode: 'kanban' })
    const toolVal = await tool!.execute(
      {
        action: 'configure',
        board: 'jira',
        layout: 'spotlight',
        speed: 2,
      },
      { signal: ac.signal },
    )
    const rendered = tool!.output.render({ action: 'configure' }, toolVal)
    expect(rendered[0]?.type).toBe('text')
    expect(rendered[0]?.text).toContain('jira')
    expect(ctx.imbusy.getSnapshot().activeState.board).toBe('jira')
    expect(ctx.imbusy.getSnapshot().activeState.layout).toBe('spotlight')

    const customOut = (await tool!.execute(
      {
        action: 'add_custom_mission',
        customMission: {
          id: 'quantum-rpc',
          sprintGoal: 'Deliver RDMA zero-copy transport',
          ticketPrefix: 'QTM',
        },
      },
      { signal: ac.signal },
    )) as { missionId: string }
    expect(customOut.missionId).toBe('quantum-rpc')

    // 4. Verify exact `connection.fetch.register` routes (and zero `/api` interceptor conflict!)
    expect(sharedApiInterceptCalled).toBe(false)
    expect(fetchRoutes.size).toBe(2)

    const getStatePath = `${RPC_CHANNEL}/${RPC_GET_STATE}`
    const dispatchPath = `${RPC_CHANNEL}/${RPC_DISPATCH}`
    const getStateRoute = fetchRoutes.get(getStatePath)
    const dispatchRoute = fetchRoutes.get(dispatchPath)
    expect(getStateRoute).toBeDefined()
    expect(dispatchRoute).toBeDefined()

    const stateResp = await getStateRoute!.fetch(
      new Request(`http://dsh.internal${getStatePath}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          type: 'client-request',
          rpcId: 'r-1',
          method: RPC_GET_STATE,
          payload: {},
        }),
      }),
    )
    expect(stateResp.status).toBe(200)
    const stateJson = (await stateResp.json()) as {
      type: string
      rpcId: string
      result: { ok: boolean; value: HostBridgeSnapshot }
    }
    expect(stateJson.type).toBe('server-response')
    expect(stateJson.rpcId).toBe('r-1')
    expect(stateJson.result.ok).toBe(true)
    expect(stateJson.result.value.activeState.missionId).toBe('quantum-rpc')

    const dispatchResp = await dispatchRoute!.fetch(
      new Request(`http://dsh.internal${dispatchPath}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          type: 'client-request',
          rpcId: 'r-2',
          method: RPC_DISPATCH,
          payload: { kind: 'set-board', board: 'workflow' },
        }),
      }),
    )
    expect(dispatchResp.status).toBe(200)
    const dispatchJson = (await dispatchResp.json()) as {
      result: { ok: boolean; value: HostBridgeSnapshot }
    }
    expect(dispatchJson.result.ok).toBe(true)
    expect(dispatchJson.result.value.activeState.board).toBe('workflow')

    // A stale poll cannot overwrite a remote scene or playhead change.
    const scene = ctx.imbusy.dispatch({
      kind: 'set-desk',
      config: { scene: 'rush', mode: 'kanban', size: 8 },
    })
    const report = async (seq: number, time: number) => {
      await getStateRoute!.fetch(
        new Request(`http://dsh.internal${getStatePath}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            type: 'client-request',
            rpcId: 'update',
            method: RPC_GET_STATE,
            payload: { args: { seq, desk: scene.desk, position: { round: 7, time } } },
          }),
        }),
      )
    }
    await report(scene.lastCommand!.seq, 7123)
    expect(ctx.imbusy.getSnapshot().position).toMatchObject({ time: 7123, round: 7 })
    ctx.imbusy.dispatch({ kind: 'seek-desk', position: { round: 7, time: 2156 } })
    await report(scene.lastCommand!.seq, 8000)
    expect(ctx.imbusy.getSnapshot().position).toMatchObject({ time: 2156, round: 7 })

    // 5. Verify clean disposal removes exact Fetch routes, commands, and tools
    fiber.dispose()
    await new Promise((r) => setTimeout(r, 10))
    expect(fetchRoutes.size).toBe(0)
    expect(registeredCommands.size).toBe(0)
    expect(registeredTools.size).toBe(0)
  })
})
