import { softwareTask, validateSoftware, type Software } from './development.ts'
import type { Mode, Text, ProjectId } from './catalog.ts'
import { workflows, profiles, signals, type Profile } from './workflows.ts'

export const textLimit = 32 * 1024
export const workArt: Record<Profile, ProjectId> = {
  warehouse: 'stock-hold',
  receiving: 'label-desk',
  packing: 'pick-wave',
  sales: 'order-hub',
  support: 'ship-notice',
  office: 'pay-guard',
  software: 'order-service',
}

// Null means "follow the template in the current language". User edits are plain text.
export interface WorkSpec {
  profile: Profile
  software?: Software
  volume: number
  unit?: string
  title?: string
  tasks: (string | null)[]
}
export interface SavedWork {
  spec: WorkSpec
  mode: Mode
}
export const preset = (profile: Profile): WorkSpec => ({
  profile,
  volume: workflows[profile].volume,
  tasks: Array(profile === 'software' ? 8 : 5).fill(null),
  ...(profile === 'software' ? { software: { stack: 'general' as const, intent: 'develop' as const } } : {}),
})

function label(s: unknown): string {
  if (
    typeof s !== 'string' ||
    !s.trim() ||
    Array.from(s.trim()).length > 72 ||
    /[\p{Cc}\u2028-\u202e\u2066-\u2069]/u.test(s)
  )
    throw Error('label')
  return s.trim()
}
function validUnit(unit: string) {
  if (!/^\p{L}{1,10}$/u.test(unit)) return false
  let width = 0
  for (const c of unit)
    width += /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\uff01-\uff60]/u.test(c)
      ? 2
      : 1
  return width <= 10
}
export function parseVolume(raw: string, previous?: string) {
  const input = raw.trim().match(/^(\d+)\s*(.*)$/u)
  const volume = Number(input?.[1])
  const unit = input?.[2] || previous
  if (!Number.isInteger(volume) || volume < 1 || volume > 99999 || (unit !== undefined && !validUnit(unit)))
    throw Error('volume')
  return { volume, unit }
}
// Whitelist fields even when restoring a manually edited storage item. Never spread input
// into a preset, the host bridge or the shared preference key.
export function validateWork(value: unknown): WorkSpec {
  const spec = value as WorkSpec
  if (
    !spec ||
    !profiles.includes(spec.profile) ||
    !Number.isInteger(spec.volume) ||
    (spec.unit !== undefined && typeof spec.unit !== 'string') ||
    !Array.isArray(spec.tasks) ||
    spec.tasks.length < 1 ||
    spec.tasks.length > 24
  )
    throw Error('work')
  return {
    profile: spec.profile,
    ...(spec.profile === 'software'
      ? { volume: 1, software: validateSoftware(spec.software) }
      : parseVolume(String(spec.volume), spec.unit)),
    title: spec.title !== undefined ? label(spec.title) : undefined,
    tasks: Array.from(spec.tasks, (s, i) =>
      s === null && (i < 5 || spec.profile === 'software') ? null : label(s),
    ),
  }
}

export function validateSaved(value: unknown): SavedWork {
  const work = value as SavedWork
  if (!work || (work.mode !== 'explore' && work.mode !== 'kanban')) throw Error('mode')
  return { spec: validateWork(work.spec), mode: work.mode }
}

export function stageFor(i: number, count: number) {
  if (count <= 5) return i
  if (!i) return 0
  if (i === count - 1) return 4
  return 1 + Math.floor((3 * (i - 1)) / (count - 2))
}
export const localized = (literal: string | undefined | null, fallback: Text): Text =>
  literal ? [literal, literal] : fallback
export function taskTitle(spec: WorkSpec, i: number): Text {
  if (spec.software) return localized(spec.tasks[i], softwareTask(spec.software, i).title)
  return localized(spec.tasks[i], workflows[spec.profile].steps[Math.min(i, 4)]!.title)
}
export function parseChecklist(text: string) {
  if (new TextEncoder().encode(text).length > textLimit) throw Error('length')
  const tasks: string[] = []
  let title: string | undefined
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r\n?|\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('# ')) {
      if (title || tasks.length) throw Error('heading')
      title = label(line.slice(2))
    } else {
      tasks.push(label(line.replace(/^[-*+] +/, '').replace(/^\[[ xX]\] +/, '')))
    }
  }
  if (!tasks.length || tasks.length > 24) throw Error('count')
  return { title, tasks }
}

export type Detection = {
  profile: Profile
  origin: 'header' | 'filename' | 'folder'
  clues: Text[]
  software?: Software
}
function normalize(text: string) {
  return (
    ' ' +
    text
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ') +
    ' '
  )
}
export function recognize(values: string[], origin: Detection['origin']): Detection {
  const words = values.map(normalize)
  const matches = signals.filter((signal) =>
    signal[3].some((term) => {
      const needle = /^[\x00-\x7f]+$/.test(term) ? ' ' + term + ' ' : term
      return words.some((word) => word.includes(needle))
    }),
  )
  let best = 0
  let result: Detection = { profile: 'office', origin, clues: [] }
  for (const profile of profiles) {
    const found = matches.filter((m) => m[0] === profile)
    // Unique concepts, then strongest individual signal as a tie-breaker.
    const score = found.reduce((n, m) => n + m[1], 0) * 256 + Math.max(0, ...found.map((m) => m[1]))
    if (score > best) {
      best = score
      result = { profile, origin, clues: found.slice(0, 3).map((m) => m[2]) }
    } else if (score === best && score) result = { profile: 'office', origin, clues: [] }
  }
  return result
}
export function recognizeHeader(text: string) {
  const first = text.slice(0, textLimit + 1).split(/[\r\n]/, 1)[0]!
  if (new TextEncoder().encode(first).length > textLimit) throw Error('length')
  return recognize([first], 'header')
}
