import { type Text } from './catalog.ts'
import { projects, kinds, overrides, patches, type Intent, type Stack } from './samples.ts'
import { workflows } from './workflows.ts'

export type Software = { stack: Stack; intent: Intent }
export const stacks = Object.keys(projects) as Stack[]
export const intents = Object.keys(kinds) as Intent[]
export function validateSoftware(value: unknown): Software {
  const choice = value as Software
  if (!choice || !stacks.includes(choice.stack) || !intents.includes(choice.intent)) throw Error('work')
  return { stack: choice.stack, intent: choice.intent }
}
export function developmentBrief({ stack, intent }: Software) {
  const topic = kinds[intent]
  const base = workflows.software
  return {
    name: projects[stack].name,
    goal: topic.goal ?? base.goal,
    rule: topic.rule ?? base.rule,
    proof: topic.proof ?? base.proof,
  }
}
interface Match {
  slot: number
  stack?: Stack
  intent?: Intent
}
export interface Patch extends Match {
  file: string
  language: string
  lines: readonly string[]
}
const examples: readonly Patch[] = patches
const descriptions: readonly (Match & { title: Text; detail: Text })[] = overrides
const roles: Text[] = [
  ['需求', 'Requirements'],
  ['导入逻辑', 'Import logic'],
  ['接口', 'API'],
  ['界面', 'Interface'],
  ['回归测试', 'Tests'],
  ['数据存储', 'Storage'],
  ['客户端', 'Client'],
  ['文件解析', 'Parser'],
]
export function softwareTask({ stack, intent }: Software, slot: number) {
  const match = (rule: Match) =>
    rule.slot === slot && (!rule.stack || rule.stack === stack) && (!rule.intent || rule.intent === intent)
  const copy = descriptions.find(match) ?? workflows.software.steps[slot]
  const patch = examples.find(match)
  if (!copy || !patch) throw Error('work')
  const output = roles[slot] ?? ([patch.language, patch.language] as Text)
  return { title: copy.title, detail: copy.detail, output, patch }
}

// Directory APIs offer names, not a trustworthy way to distinguish symbolic links.
// Never follow entries. The input and the actual repository name stop at this boundary.
const markers: [Stack, string[]][] = [
  ['rust', ['Cargo.toml']],
  ['go', ['go.mod', 'go.work']],
  ['apple', ['Package.swift']],
  ['python', ['pyproject.toml', 'setup.py', 'Pipfile', 'requirements.txt', 'setup.cfg']],
  ['jvm', ['pom.xml', 'build.gradle', 'build.gradle.kts', 'settings.gradle.kts']],
  ['dotnet', ['global.json', 'Directory.Build.props']],
  ['native', ['CMakeLists.txt', 'meson.build']],
  ['web', ['package.json', 'tsconfig.json', 'deno.json', 'index.html']],
]
export function detectProject(names: readonly string[]) {
  const root = new Set(names.slice(0, 256))
  if (!root.has('.git')) return
  const stack: Stack =
    markers.find(([, files]) => files.some((name) => root.has(name)))?.[0] ??
    ([...root].some((name) => /\.(?:uproject|vcxproj)$/.test(name))
      ? 'native'
      : [...root].some((name) => /\.(?:slnx?|csproj|fsproj)$/.test(name))
        ? 'dotnet'
        : 'general')
  const clues: Text[] = [['Git 项目', 'Git project']]
  if (stack !== 'general') clues.push([projects[stack].label, projects[stack].label])
  if (['tests', 'test', '__tests__'].some((n) => root.has(n))) clues.push(['测试目录', 'Tests'])
  if (root.has('docs')) clues.push(['项目文档', 'Docs'])
  if (root.has('Jenkinsfile') || root.has('.gitlab-ci.yml')) clues.push(['持续集成', 'CI'])
  return {
    profile: 'software' as const,
    origin: 'folder' as const,
    clues,
    software: { stack, intent: 'develop' as const },
  }
}
