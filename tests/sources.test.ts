// @vitest-environment jsdom
import { it, describe, expect } from 'vitest'
import { File } from 'node:buffer'
import { deflateRawSync } from 'node:zlib'
import { sheetHeadings, suggestFile, importList, droppedFolder } from '../src/client/desk/sources.ts'

// Synthetic archives only. The visible sheet uses a relationship rather than a
// hard-coded sheet1, which deliberately contains a different workflow.
function file(name: string, body: Buffer | string) {
  return new File([body], name) as unknown as globalThis.File
}
function workbook({
  zip = true,
  external = false,
  body = '',
  strings = '',
  target = '/xl/worksheets/sheet5.xml',
} = {}) {
  const entries = {
    'xl/workbook.xml':
      '<workbook xmlns:r="urn:rels"><sheets><sheet name="private" r:id="rId5"/><sheet name="other" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId5" Target="' +
      target +
      '" ' +
      (external ? 'TargetMode="External"' : '') +
      '/></Relationships>',
    'xl/worksheets/sheet1.xml':
      '<worksheet><sheetData><row><c t="str"><v>到货 采购 订单</v></c></row></sheetData></worksheet>',
    'xl/worksheets/sheet5.xml': '<worksheet xmlns="urn:test"><sheetData>' + body + '</sheetData></worksheet>',
    'xl/sharedStrings.xml': '<sst>' + strings + '</sst>',
  }
  let offset = 0
  const data: Buffer[] = [],
    central: Buffer[] = []
  for (const [name, text] of Object.entries(entries)) {
    const bytes = Buffer.from(text)
    const block = zip ? deflateRawSync(bytes) : bytes
    const h = Buffer.alloc(30)
    h.writeUInt32LE(0x04034b50)
    h.writeUInt16LE(20, 4)
    h.writeUInt16LE(zip ? 8 : 0, 8)
    h.writeUInt32LE(block.length, 18)
    h.writeUInt32LE(bytes.length, 22)
    h.writeUInt16LE(name.length, 26)
    const c = Buffer.alloc(46)
    c.writeUInt32LE(0x02014b50)
    h.copy(c, 6, 4, 30)
    c.writeUInt32LE(offset, 42)
    data.push(h, Buffer.from(name), block)
    central.push(c, Buffer.from(name))
    offset += h.length + name.length + block.length
  }
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(data.length / 3, 8)
  end.writeUInt16LE(data.length / 3, 10)
  end.writeUInt32LE(Buffer.concat(central).length, 12)
  end.writeUInt32LE(offset, 16)
  return file('private-订单.xlsx', Buffer.concat([...data, ...central, end]))
}

describe('Local source projection', () => {
  it('takes only first-sheet header strings and skips formulas, numbers, unrelated indexes, later rows and filename clues', async () => {
    const body =
      '<row><c t="s"><v>1</v></c><c t="str"><f>TEST</f><v>盘点 库存</v></c><c><v>2026</v></c><c t="inlineStr"><is><t>tracking number</t></is></c></row><row><c t="str"><v>销售 客户 订单</v></c></row>'
    const strings =
      '<si><t>private-001</t></si><si><r><t>pack</t></r><r><t>ing</t></r></si><si><t>投诉 工单</t></si>'
    for (const zip of [true, false]) {
      const f = workbook({ zip, body, strings })
      expect(await sheetHeadings(f)).toEqual(['tracking number', 'packing'])
      expect(await suggestFile(f)).toMatchObject({ profile: 'packing', origin: 'header' })
    }
  })
  it('handles empty sheets and rejects invalid links, truncated or oversized XML and missing string references', async () => {
    expect(await sheetHeadings(workbook())).toEqual([])
    expect(await suggestFile(workbook())).toMatchObject({ profile: 'sales', origin: 'filename' })
    for (const f of [
      workbook({ external: true }),
      workbook({ target: '../xl/worksheets/sheet5.xml' }),
      workbook({ body: '<row><c t="s"><v>15</v></c></row>' }),
      workbook({ body: '<row>' + '<c t="str"><v>header</v></c>'.repeat(257) + '</row>' }),
      workbook({ body: '<row>' + ' '.repeat(300000) + '</row>' }),
      workbook({ body: '<!DOCTYPE worksheet><row/>' }),
      file('a.xlsx', 'bad file'),
    ])
      await expect(sheetHeadings(f)).rejects.toThrow()
    await expect(sheetHeadings({ size: 64 * 1024 * 1024 + 1 } as Blob)).rejects.toThrow()
  })
  it('matches a file stem as a fallback, never reads row data, checks the list size and limits directory enumeration', async () => {
    expect(await suggestFile(file('private-盘点.csv', 'unknown,field\r到货,采购,供应商'))).toMatchObject({
      origin: 'filename',
      profile: 'warehouse',
    })
    expect(await suggestFile(file('private-工单.tsv', '到货\t供应商\n工单,投诉\n'))).toMatchObject({
      origin: 'header',
      profile: 'receiving',
    })
    expect(await importList(file('private.md', '# 下午发货\n- 交货'))).toEqual({
      title: '下午发货',
      tasks: ['交货'],
    })
    await expect(importList(file('private.txt', Buffer.alloc(33000)))).rejects.toThrow()
    await expect(importList(file('private.txt', Buffer.from([255, 255])))).rejects.toThrow()
    await expect(suggestFile(file('private.xls', '订单'))).rejects.toThrow()
    let rounds = 0
    const result = await droppedFolder({
      name: 'private',
      createReader() {
        return {
          readEntries(cb: (a: object[]) => void) {
            rounds++
            cb(
              Array.from({ length: 100 }, (_, i) => ({
                name: rounds === 1 ? '工单.md' : rounds === 3 && i >= 56 ? '到货采购入库.md' : 'unknown',
                isFile: true,
              })),
            )
          },
        }
      },
    } as unknown as FileSystemDirectoryEntry)
    expect(result.profile).toBe('support')
    expect(rounds).toBe(3)
  })
})
