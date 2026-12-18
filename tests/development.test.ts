import { describe, it, expect } from 'vitest'
import { detectProject, intents, softwareTask, stacks } from '../src/core/desk/development.ts'
import { checkAt } from '../src/core/desk/development-plan.ts'
import { frameAt, search } from '../src/core/desk/frame.ts'
import { projects, kinds } from '../src/core/desk/samples.ts'
import { planShift } from '../src/core/desk/shift.ts'
import { preset, validateSaved } from '../src/core/desk/work.ts'
import { DeskModel } from '../src/client/desk/model.ts'
import { droppedFolder, fromNames } from '../src/client/desk/sources.ts'

describe('Anonymous project suggestions', () => {
  it('matches only a direct Git marker and prioritizes familiar toolchains independent of order', () => {
    const names = ['.git', 'package.json', 'Cargo.toml', 'test', 'docs', 'Jenkinsfile', 'PRIVATE_FILE']
    expect(fromNames('PRIVATE_ROOT', names)).toEqual(fromNames('', names.slice().reverse()))
    const match = fromNames('PRIVATE_ROOT', names)
    expect(match.software).toEqual({ stack: 'rust', intent: 'develop' })
    expect(match.clues.map((v) => v[1])).toEqual(['Git project', 'Rust', 'Tests', 'Docs', 'CI'])
    expect(JSON.stringify(match)).not.toMatch(/PRIVATE|Cargo|\.toml|Jenkinsfile|\.git/)
    expect(fromNames('仓库盘点', names.slice(1)).software).toBeUndefined()
    expect(detectProject(['my/.git', 'nested/.git', 'Cargo.toml'])).toBeUndefined()
    expect(detectProject([...Array(256).fill('x'), '.git'])).toBeUndefined()
    for (const [name, stack] of Object.entries({
      'Cargo.toml': 'rust',
      'go.work': 'go',
      'Package.swift': 'apple',
      'setup.cfg': 'python',
      'build.gradle.kts': 'jvm',
      'Directory.Build.props': 'dotnet',
      'CMakeLists.txt': 'native',
      'deno.json': 'web',
      'game.uproject': 'native',
      'My.csproj': 'dotnet',
      'readme.md': 'general',
    }))
      expect(detectProject(['.git', name])?.software.stack).toBe(stack)
  })
  it('does not descend into .git, open a manifest, inspect a pointer or keep names', async () => {
    for (const marker of ['file', 'directory']) {
      let calls = 0
      const folder = {
        name: 'PRIVATE_ROOT',
        createReader() {
          return {
            readEntries(done: (batch: unknown[]) => void) {
              done(
                calls++ > 0
                  ? []
                  : ['.git', 'package.json', 'PRIVATE_FILE'].map((name) => ({
                      name,
                      isFile: name !== '.git' || marker === 'file',
                      isDirectory: name === '.git' && marker === 'directory',
                      createReader() {
                        throw Error('entered .git')
                      },
                      file() {
                        throw Error('opened file')
                      },
                    })),
              )
            },
          }
        },
      } as unknown as FileSystemDirectoryEntry
      const result = await droppedFolder(folder)
      expect(calls).toBe(2)
      expect(result.profile).toBe('software')
      expect(result.software?.stack).toBe('web')
      expect(JSON.stringify(result)).not.toContain('PRIVATE')
    }
  })
  it('keeps only known choices and typed titles across a save', () => {
    const restored = validateSaved({
      mode: 'kanban',
      spec: {
        ...preset('software'),
        title: 'Test project',
        path: 'PRIVATE',
        unit: 'PRIVATE',
        software: {
          stack: 'python',
          intent: 'docs',
          branch: 'PRIVATE',
          clues: ['PRIVATE'],
          file: 'PRIVATE',
          command: 'PRIVATE',
        },
      },
    })
    expect(restored.spec.title).toBe('Test project')
    expect(restored.spec.software).toEqual({ stack: 'python', intent: 'docs' })
    expect(JSON.stringify(restored)).not.toContain('PRIVATE')
    for (const invalid of [
      null,
      {},
      'rust',
      { stack: 'constructor', intent: 'test' },
      { stack: 'web', intent: 'PRIVATE' },
    ])
      expect(() =>
        validateSaved({ mode: 'explore', spec: { ...restored.spec, software: invalid } }),
      ).toThrow()
    const shift = validateSaved({
      mode: 'explore',
      spec: { ...preset('office'), software: restored.spec.software },
    })
    expect(shift.spec.software).toBeUndefined()
  })
})
describe('Simulated development handoff', () => {
  it('provides localized roles and inert files for every stack, task type and slot', () => {
    expect(stacks).toHaveLength(9)
    expect(intents).toHaveLength(7)
    for (const stack of stacks)
      for (const intent of intents) {
        const spec = { ...preset('software'), software: { stack, intent }, tasks: Array(24).fill(null) }
        const plan = planShift(spec)
        expect(plan.teams[0]!.brief.title).toEqual(projects[stack].name)
        if (kinds[intent].goal) expect(plan.scene.objective).toEqual(kinds[intent].goal)
        for (const t of plan.teams[0]!.tasks) {
          const example = softwareTask({ stack, intent }, t.slot)
          expect(t.title).toEqual(example.title)
          expect(t.file).toMatch(/^[\w/-]+(?:\.\w+)+$/)
          expect(example.patch.lines.length).toBeGreaterThan(0)
          expect(t.title.every((s) => s.length > 0)).toBe(true)
        }
        const sample = softwareTask({ stack, intent }, 1)
        if (stack === 'rust') expect(sample.patch.file).toBe('src/import.rs')
        if (intent === 'release')
          expect(softwareTask({ stack, intent }, 4).patch.file).toBe('tests/rollback.sh')
      }
  })
  it('switches failure, retry and release exactly at their time boundaries', () => {
    const plan = planShift({ ...preset('software'), software: { stack: 'rust', intent: 'fix' } })
    const run = plan.work.development!
    expect(plan.size).toBe(8)
    expect(
      [run.test - 1, run.test, run.failed, run.retry, run.passed].map((time) => checkAt(run, time)),
    ).toEqual(['queued', 'running', 'failed', 'retry', 'passed'])
    const failure = frameAt(plan, run.failed)
    expect(failure.active.label[0]).toBe('修复重复写入')
    expect(failure.active.file).toBe('src/import.rs')
    expect(failure.active.name[0]).toBe('程浩')
    expect(search(failure, 'src/import.rs', 0).map((t) => t.slot)).toEqual([1])
    expect(failure.teams[0]!.tasks.filter((t) => t.status === 'blocked').map((t) => t.slot)).toEqual([2, 6])
    expect(failure.teams[0]!.tasks.filter((t) => t.status === 'done').map((t) => t.slot)).toEqual([0, 5, 7])
    expect(frameAt(plan, run.retry).active.status).toBe('review')
    expect(frameAt(plan, run.passed).active.slot).toBe(2)
    expect(frameAt(plan, run.passed - 1).byKey.get('work/2')?.status).toBe('wait')
    expect(frameAt(plan, run.passed).latest.kind).toBe('handoff')
    expect(frameAt(plan, plan.release - 1).released).toBe(false)
    expect(frameAt(plan, plan.release).teams[0]!.done).toBe(8)
  })
  it('keeps ordered task spans and never depends on itself for lists of 1–24 people', () => {
    for (let length = 1; length <= 24; length++) {
      const spec = { ...preset('software'), tasks: Array.from({ length }, (_, i) => 'Task ' + i) }
      const plan = planShift(spec)
      const team = plan.teams[0]!
      for (const t of team.tasks)
        for (let i = 1; i < t.spans.length; i++)
          expect(t.spans[i]!.start).toBeGreaterThanOrEqual(t.spans[i - 1]!.end)
      for (const e of plan.events) {
        const f = frameAt(plan, e.time)
        expect(f.teams[0]!.tasks.every((t) => !t.up.includes(t.key) && !t.down.includes(t.key))).toBe(true)
        expect(f.teams[0]!.tasks.every((t) => t.pc >= 0 && t.pc <= 100)).toBe(true)
      }
      expect(frameAt(plan, plan.release).teams[0]!.pc).toBe(100)
    }
  })
  it('keeps the project across rounds without replacing the built-in order demo', () => {
    const model = new DeskModel()
    const spec = {
      ...preset('software'),
      software: { stack: 'web' as const, intent: 'feature' as const },
      title: 'Name',
    }
    model.dispatch({ type: 'start-work', spec, mode: 'kanban' })
    model.tick(model.snapshot().frame.plan.duration + 4)
    expect(model.snapshot().frame.plan.work?.spec).toMatchObject(spec)
    expect(model.position()).toEqual({ time: 4, round: 2 })
    model.configure({ scene: 'software' })
    expect(model.snapshot().frame.plan.work).toBeUndefined()
    expect(model.snapshot().frame.plan.scene.title[0]).toBe('订单系统升级')
  })
})
