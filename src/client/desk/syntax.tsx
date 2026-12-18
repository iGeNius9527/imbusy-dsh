import type { ReactNode } from 'react'

export type TokenKind = 'plain' | 'kw' | 'ty' | 'str' | 'num' | 'fn' | 'cm' | 'attr'

const KEYWORDS = new Set([
  'fn',
  'let',
  'mut',
  'if',
  'else',
  'return',
  'match',
  'pub',
  'use',
  'async',
  'await',
  'const',
  'var',
  'function',
  'import',
  'from',
  'export',
  'def',
  'in',
  'not',
  'and',
  'or',
  'assert',
  'func',
  'package',
  'type',
  'struct',
  'guard',
  'try',
  'val',
  'auto',
  'void',
  'int',
  'uint32',
  'SELECT',
  'INSERT',
  'INTO',
  'FROM',
  'WHERE',
  'NOT',
  'EXISTS',
  'AS',
  'CREATE',
  'UNIQUE',
  'INDEX',
  'ON',
  'GROUP',
  'BY',
  'HAVING',
  'COUNT',
])

const CONSTANTS = new Set(['true', 'false', 'nil', 'null', 'None', 'Ok', 'Err', 'Some'])

const TOKEN_RE =
  /(\/\/.*$|--.*$|#\[[^\]]+\]|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*!?(?=\s*\()|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm

export function highlightCode(line: string, language?: string): ReactNode {
  if (!line) return line
  if (language === 'Markdown') {
    if (line.startsWith('#')) return <span data-tok="kw">{line}</span>
    return line
  }
  if (language === 'Shell' && line.trimStart().startsWith('#')) {
    return <span data-tok="cm">{line}</span>
  }

  const out: ReactNode[] = []
  let last = 0
  let key = 0
  TOKEN_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = TOKEN_RE.exec(line)) !== null) {
    if (m.index > last) {
      out.push(line.slice(last, m.index))
    }
    const text = m[0]
    let kind: TokenKind = 'plain'
    if (text.startsWith('//') || text.startsWith('--')) {
      kind = 'cm'
    } else if (text.startsWith('#[')) {
      kind = 'attr'
    } else if (text.startsWith('"') || text.startsWith("'")) {
      kind = 'str'
    } else if (/^\d/.test(text)) {
      kind = 'num'
    } else if (KEYWORDS.has(text)) {
      kind = 'kw'
    } else if (CONSTANTS.has(text) || /^[A-Z][A-Za-z0-9_]*$/.test(text)) {
      kind = 'ty'
    } else if (text.endsWith('!') || line[m.index + text.length] === '(') {
      kind = 'fn'
    }

    if (kind === 'plain') {
      out.push(text)
    } else {
      out.push(
        <span key={key++} data-tok={kind}>
          {text}
        </span>,
      )
    }
    last = m.index + text.length
  }
  if (last < line.length) {
    out.push(line.slice(last))
  }
  return out.length ? out : line
}
