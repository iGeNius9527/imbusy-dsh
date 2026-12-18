/**
 * Fast, Zero-Regex Single-Pass Lexical Code & Unified-Diff Tokenizer
 * supporting all 13 polyglot languages & Markdown tables.
 */
import type { CodeLang } from '../types.ts'

export type SyntaxTokenRole =
  | 'plain'
  | 'keyword'
  | 'type'
  | 'fn'
  | 'string'
  | 'number'
  | 'comment'
  | 'macro'
  | 'operator'

export interface SyntaxSpan {
  readonly role: SyntaxTokenRole
  readonly text: string
}

export type DiffLineKind = 'normal' | 'add' | 'del' | 'hunk'

export interface TokenizedCodeLine {
  readonly diffKind: DiffLineKind
  readonly prefix: string
  readonly spans: readonly SyntaxSpan[]
}

const KEYWORDS = new Set([
  'fn', 'pub', 'let', 'mut', 'const', 'var', 'if', 'else', 'for', 'in', 'while', 'loop',
  'match', 'return', 'async', 'await', 'impl', 'struct', 'enum', 'trait', 'type', 'use',
  'import', 'export', 'from', 'function', 'class', 'interface', 'actor', 'func', 'defer',
  'select', 'case', 'go', 'package', 'def', 'try', 'with', 'suspend', 'val', 'private',
  'CREATE', 'TABLE', 'INDEX', 'ALTER', 'SET', 'ON', 'USING', 'WITH', 'IF', 'NOT', 'EXISTS',
  'CONCURRENTLY', 'message', 'true', 'false', 'null', 'nil', 'None', 'Ok', 'Err', 'Some',
])

const BUILTIN_TYPES = new Set([
  'u8', 'u16', 'u32', 'u64', 'usize', 'i32', 'i64', 'f32', 'f64', 'bool', 'str', 'String',
  'Vec', 'Result', 'Option', 'Map', 'Set', 'Tensor', 'Float32Array', 'GPUCommandEncoder',
  'uint32_t', 'uint64', 'fixed32', 'bytes', 'float', 'float4', 'int', 'void', 'vec2', 'vec3',
  'fd_t', 'IoUring', 'CAMetalDrawable', 'MTLCommandBuffer', 'CFTimeInterval', 'TransferIntent',
])

function isIdentStart(ch: string): boolean {
  const c = ch.charCodeAt(0)
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 64 || c === 35
}

function isIdentCont(ch: string): boolean {
  const c = ch.charCodeAt(0)
  return isIdentStart(ch) || (c >= 48 && c <= 57) || c === 33
}

function isDigit(ch: string): boolean {
  const c = ch.charCodeAt(0)
  return c >= 48 && c <= 57
}

export function tokenizeCodeLine(raw: string, lang: CodeLang): TokenizedCodeLine {
  if (raw.startsWith('@@')) {
    return { diffKind: 'hunk', prefix: '', spans: [{ role: 'macro', text: raw }] }
  }

  let diffKind: DiffLineKind = 'normal'
  let prefix = ''
  let body = raw

  if (lang !== 'markdown') {
    if (raw.startsWith('+') && !raw.startsWith('++')) {
      diffKind = 'add'
      prefix = '+'
      body = raw.slice(1)
    } else if (raw.startsWith('-') && !raw.startsWith('--')) {
      diffKind = 'del'
      prefix = '-'
      body = raw.slice(1)
    }
  }

  if (lang === 'markdown') {
    if (body.startsWith('#')) {
      return { diffKind, prefix, spans: [{ role: 'keyword', text: body }] }
    }
    if (body.startsWith('|') || body.startsWith('┌') || body.startsWith('│') || body.startsWith('├') || body.startsWith('└')) {
      return { diffKind, prefix, spans: [{ role: 'type', text: body }] }
    }
  }

  const spans: SyntaxSpan[] = []
  const pushSpan = (role: SyntaxTokenRole, text: string): void => {
    if (!text) return
    const prev = spans[spans.length - 1]
    if (prev && prev.role === role) {
      spans[spans.length - 1] = { role, text: prev.text + text }
    } else {
      spans.push({ role, text })
    }
  }

  let i = 0
  const n = body.length
  while (i < n) {
    const ch = body[i]!
    const next = body[i + 1]

    // Line comments (`//`, `--` in SQL, `#` in Python/Shell)
    if (
      (ch === '/' && next === '/')
      || (lang === 'sql' && ch === '-' && next === '-')
      || ((lang === 'python' || lang === 'shell') && ch === '#')
    ) {
      pushSpan('comment', body.slice(i))
      break
    }

    // String literals
    if (ch === '"' || ch === '\'') {
      const quote = ch
      let j = i + 1
      while (j < n) {
        if (body[j] === '\\') {
          j += 2
          continue
        }
        if (body[j] === quote) {
          j += 1
          break
        }
        j += 1
      }
      pushSpan('string', body.slice(i, j))
      i = j
      continue
    }

    // Numbers
    if (isDigit(ch)) {
      let j = i + 1
      while (j < n && (isDigit(body[j]!) || body[j] === '.' || body[j] === '_' || body[j] === 'x' || body[j] === 'f')) {
        j += 1
      }
      pushSpan('number', body.slice(i, j))
      i = j
      continue
    }

    // Identifiers, keywords, types, macros/decorators, and function calls
    if (isIdentStart(ch)) {
      let j = i + 1
      while (j < n && isIdentCont(body[j]!)) {
        j += 1
      }
      const word = body.slice(i, j)
      if (word.startsWith('@') || word.startsWith('#') || word.endsWith('!')) {
        pushSpan('macro', word)
      } else if (KEYWORDS.has(word)) {
        pushSpan('keyword', word)
      } else if (BUILTIN_TYPES.has(word) || (word.charCodeAt(0) >= 65 && word.charCodeAt(0) <= 90 && word.length > 1)) {
        pushSpan('type', word)
      } else if (body[j] === '(') {
        pushSpan('fn', word)
      } else {
        pushSpan('plain', word)
      }
      i = j
      continue
    }

    if ('+-*/=<>!&|:?'.includes(ch)) {
      pushSpan('operator', ch)
      i += 1
      continue
    }

    pushSpan('plain', ch)
    i += 1
  }

  return { diffKind, prefix, spans }
}
