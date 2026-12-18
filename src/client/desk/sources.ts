// Deliberately renderer-only. Nothing here resolves an OS path or contacts the host.
import { detectProject } from '../../core/desk/development.ts'
import { parseChecklist, recognize, textLimit, type Detection } from '../../core/desk/work.ts'

const stem = (name: string) => name.replace(/\.[^.]*$/, '')
const utf8 = new TextDecoder('utf-8', { fatal: true })
const requireValid: (value: unknown) => asserts value = (value) => {
  if (!value) throw Error('source')
}

export function decodeHeading(bytes: Uint8Array): string {
  if ((bytes[0] === 255 && bytes[1] === 254) || (bytes[0] === 254 && bytes[1] === 255)) {
    return new TextDecoder(bytes[0] === 255 ? 'utf-16le' : 'utf-16be').decode(bytes).split(/[\r\n]/, 1)[0]!
  }
  const end = bytes.findIndex((b) => b === 10 || b === 13)
  const first = end === -1 ? bytes : bytes.subarray(0, end)
  try {
    return utf8.decode(first)
  } catch {
    return new TextDecoder('gbk').decode(first)
  }
}
export async function importList(file: File) {
  requireValid(/\.(txt|md)$/i.test(file.name) && file.size <= textLimit)
  return parseChecklist(utf8.decode(await file.arrayBuffer()))
}

export async function suggestFile(file: File): Promise<Detection> {
  requireValid(/\.(xlsx|csv|tsv|txt|md)$/i.test(file.name))
  const values = /\.xlsx$/i.test(file.name)
    ? await sheetHeadings(file)
    : [decodeHeading(new Uint8Array(await file.slice(0, textLimit).arrayBuffer()))]
  const result = recognize(values, 'header')
  return result.clues.length ? result : recognize([stem(file.name)], 'filename')
}

// Request a single directory handle or a dropped entry. Never use the recursive
// webkitdirectory picker or open a file from the directory.
export function fromNames(folder: string, names: string[]): Detection {
  const git = detectProject(names)
  if (git) return git
  const visible = names.slice(0, 256).filter((n) => n && !n.startsWith('.') && !n.startsWith('~$'))
  const result = recognize(visible.map(stem), 'folder')
  return result.clues.length ? result : recognize([stem(folder)], 'folder')
}
type Directory = { name: string; keys: () => AsyncIterableIterator<string> }
const picker = () =>
  (window as Window & { showDirectoryPicker?: (opts: { mode: 'read' }) => Promise<Directory> })
    .showDirectoryPicker
export function folderSupported() {
  return typeof picker() === 'function'
}
export async function suggestFolder() {
  const choose = picker()
  requireValid(choose)
  const folder = await choose.call(window, { mode: 'read' })
  const names: string[] = []
  for await (const name of folder.keys()) {
    names.push(name)
    if (names.length >= 256) break
  }
  return fromNames(folder.name, names)
}
export async function droppedFolder(folder: FileSystemDirectoryEntry) {
  const reader = folder.createReader()
  const names: string[] = []
  while (names.length < 256) {
    const items = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject),
    )
    if (!items.length) break
    for (const item of items) {
      names.push(item.isFile || item.isDirectory ? item.name : '')
      if (names.length === 256) break
    }
  }
  return fromNames(folder.name, names)
}

// The ZIP directory supplies offsets only. Inflate a bounded prefix of the four
// relevant XML streams in memory. No extraction, macros, formula evaluation,
// external URLs, DTDs or archive-provided paths in filesystem operations.
const manifestLimit = 256 * 1024,
  stringLimit = 2 * 1024 * 1024
async function readBook(file: Blob) {
  requireValid(file.size >= 22 && file.size <= 64 * 1024 * 1024)
  const slice = async (start: number, length: number) => {
    requireValid(start >= 0 && start + length <= file.size)
    return new DataView(await file.slice(start, start + length).arrayBuffer())
  }
  const tailLength = Math.min(file.size, 65557)
  const tail = await slice(file.size - tailLength, tailLength)
  let e = tailLength - 22
  while (
    e >= 0 &&
    (tail.getUint32(e, true) !== 0x06054b50 || e + 22 + tail.getUint16(e + 20, true) !== tailLength)
  )
    e--
  requireValid(e >= 0 && tail.getUint32(e + 4, true) === 0)
  const count = tail.getUint16(e + 10, true),
    size = tail.getUint32(e + 12, true),
    start = tail.getUint32(e + 16, true)
  requireValid(
    count > 0 && count <= 2048 && size <= stringLimit && start + size <= file.size - tailLength + e,
  )
  const central = await slice(start, size)
  const entries = new Map<string, number>()
  for (let i = 0, p = 0; i < count; i++) {
    requireValid(central.getUint32(p, true) === 0x02014b50)
    const len = central.getUint16(p + 28, true)
    const name = utf8.decode(new Uint8Array(central.buffer, p + 46, len))
    requireValid(!entries.has(name))
    entries.set(name, p)
    p += 46 + len + central.getUint16(p + 30, true) + central.getUint16(p + 32, true)
    requireValid(p <= size)
  }
  return async (path: string, limit = manifestLimit) => {
    const p = entries.get(path)
    requireValid(p !== undefined)
    const flags = central.getUint16(p + 8, true),
      method = central.getUint16(p + 10, true)
    const pos = central.getUint32(p + 42, true),
      length = central.getUint32(p + 20, true)
    requireValid(!(flags & 1) && (method === 0 || method === 8))
    const header = await slice(pos, 30)
    requireValid(
      header.getUint32(0, true) === 0x04034b50 &&
        header.getUint16(8, true) === method &&
        !(header.getUint16(6, true) & 1),
    )
    const nameLength = header.getUint16(26, true)
    const data = pos + 30 + nameLength + header.getUint16(28, true)
    requireValid(data + length <= start && utf8.decode((await slice(pos + 30, nameLength)).buffer) === path)
    const compressed = file.slice(data, data + length).stream()
    const reader = (
      method === 8 ? compressed.pipeThrough(new DecompressionStream('deflate-raw')) : compressed
    ).getReader()
    const out = new Uint8Array(limit)
    let offset = 0
    try {
      while (offset < limit) {
        const { done, value } = await reader.read()
        if (done) break
        const piece = value.subarray(0, limit - offset)
        out.set(piece, offset)
        offset += piece.length
      }
    } finally {
      await reader.cancel()
    }
    const text = new TextDecoder().decode(out.subarray(0, offset))
    requireValid(!/<!\s*(DOCTYPE|ENTITY)|<\?xml-stylesheet/i.test(text))
    return text
  }
}
function xml(text: string) {
  const document = new DOMParser().parseFromString(text, 'application/xml')
  requireValid(!document.getElementsByTagNameNS('*', 'parsererror').length)
  return document
}
function all(parent: Document | Element, name: string) {
  return Array.from(parent.getElementsByTagNameNS('*', name))
}
function stringValue(parent: Element) {
  return all(parent, 't')
    .map((t) => t.textContent ?? '')
    .join('')
}

// Cut at the first closing row even when the worksheet is much larger than
// the size budget. Preserve namespaces from the opening workbook elements.
function firstRow(data: string) {
  const sheet = /<((?:[\w.-]+:)?worksheet)\b[^>]*>/.exec(data)
  const body = /<((?:[\w.-]+:)?sheetData)\b[^>]*>/.exec(data)
  requireValid(sheet && body)
  const row = /<(?:[\w.-]+:)?row\b[^>]*\/>|<\/(?:[\w.-]+:)?row\s*>/.exec(data)
  if (!row) {
    requireValid(/<\/(?:[\w.-]+:)?sheetData\s*>|<(?:[\w.-]+:)?sheetData\b[^>]*\/>/.test(data))
    return []
  }
  const doc = xml(data.slice(0, row.index + row[0].length) + '</' + body[1] + '></' + sheet[1] + '>')
  return all(doc, 'c')
}
export async function sheetHeadings(file: Blob) {
  const part = await readBook(file)
  const sheet = all(xml(await part('xl/workbook.xml')), 'sheet')[0]
  const id = sheet && Array.from(sheet.attributes).find((a) => a.localName === 'id')?.value
  requireValid(id)
  const rel = all(xml(await part('xl/_rels/workbook.xml.rels')), 'Relationship').find(
    (el) => el.getAttribute('Id') === id,
  )
  requireValid(rel && (!rel.hasAttribute('TargetMode') || rel.getAttribute('TargetMode') === 'Internal'))
  const target = rel.getAttribute('Target')?.replace(/^\/xl\//, '')
  requireValid(target && /^worksheets\/[\w./-]+\.xml$/.test(target) && !target.includes('..'))
  const fields: string[] = []
  const indexes = new Set<number>()
  for (const c of firstRow(await part('xl/' + target))) {
    if (all(c, 'f').length) continue
    const type = c.getAttribute('t')
    const value = all(c, 'v')[0]?.textContent?.trim() ?? ''
    if (type === 's' && value) {
      requireValid(/^\d{1,7}$/.test(value))
      indexes.add(Number(value))
    } else if (type === 'inlineStr') fields.push(stringValue(c))
    else if (type === 'str') fields.push(value)
    requireValid(indexes.size + fields.length <= 256)
  }
  if (indexes.size) {
    const text = await part('xl/sharedStrings.xml', stringLimit)
    const tag = /<((?:[\w.-]+:)?sst)\b/.exec(text)?.[1]
    requireValid(tag)
    const last = Math.max(...indexes)
    let count = 0,
      cut = 0
    for (const m of text.matchAll(/<(?:[\w.-]+:)?si\b[^>]*\/>|<\/(?:[\w.-]+:)?si\s*>/g)) {
      if (count++ === last) {
        cut = m.index + m[0].length
        break
      }
    }
    requireValid(cut)
    const items = all(xml(text.slice(0, cut) + '</' + tag + '>'), 'si')
    for (const i of indexes) {
      const item = items[i]
      requireValid(item)
      fields.push(stringValue(item))
    }
  }
  return fields
}
