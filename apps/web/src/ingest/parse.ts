import {
  fileTypeFromName,
  guessColumnRoles,
  MAX_COLUMNS,
  MAX_PART_NAME,
  MAX_ROWS,
  type RawRow,
  type RawTable,
} from '@mfcd/shared'
// The build for code already inside a Web Worker: it starts no workers of its own.
import readXlsxFile from 'read-excel-file/web-worker'

// Parser adapters (docs/ingestion.md, "Parser adapters"). Pure functions: they run in a Web
// Worker in the browser (worker.ts) and directly in tests.

import { ParseError } from './parse-error'
import { MAX_TITLE_TEXT } from './limits'
import type { WrapDirection } from './pdf-layout'

export { ParseError }

export type ParseInput =
  | {
      kind: 'file'
      name: string
      bytes: Uint8Array
      /** PDF only: where wrapped text sits relative to the code; 'auto' detects it. */
      wrap?: WrapDirection | 'auto'
      /** Return the file's text in pages (for an AI assistant) instead of tables. */
      textOnly?: boolean
    }
  | {
      kind: 'paste'
      text: string
      /** The part name for the draft ("Page 321 (CPT/HCPCS)"); empty → "Pasted table". */
      name?: string
    }

export interface ParseResult {
  tables: RawTable[]
  /** PDF only: the wrap direction used (chosen, or detected under 'auto'). */
  pdfWrap?: WrapDirection
  /** Text above the table (titles), for the state-name check: PDF, text, paste. */
  titleText?: string
  /** Spreadsheet only: each table's own title text, in table order ('' for none). Only the
   * table being sent is checked for state names, so a title on another sheet is not read. */
  tableTitles?: string[]
  /** With `textOnly`: the text, one string per page (text files: per 100 lines). */
  pageTexts?: string[]
}

/** Lines per "page" of a text file, for AI cleanup parts. */
const LINES_PER_TEXT_PAGE = 100

async function extractText(input: { name: string; bytes: Uint8Array }): Promise<string[]> {
  switch (fileTypeFromName(input.name)) {
    case 'pdf': {
      const { extractPdfPages } = await import('./pdf')
      const { pageText } = await import('./pdf-layout')
      return (await extractPdfPages(input.bytes, input.name)).map(pageText)
    }
    case 'xlsx': {
      const { tables } = await parseXlsx(input.bytes, input.name)
      return tables.map((t) =>
        [`Sheet: ${t.name}`, t.header.join('\t'), ...t.rows.map((r) => r.cells.join('\t'))].join(
          '\n',
        ),
      )
    }
    case 'csv':
    case 'txt':
    case 'json': {
      const lines = decode(input.bytes).split(/\r?\n/)
      const pages: string[] = []
      for (let i = 0; i < lines.length; i += LINES_PER_TEXT_PAGE) {
        pages.push(lines.slice(i, i + LINES_PER_TEXT_PAGE).join('\n'))
      }
      return pages
    }
    case null:
      throw new ParseError('Use a CSV, JSON, text, Excel or PDF file.')
  }
}

/** How far down a file the header row may sit below a title block. */
const HEADER_SEARCH_ROWS = 50
/** A header cell is short; a longer cell that says "code" is a title or a sentence. */
const MAX_HEADER_CELL = 40

const isBlank = (cells: readonly string[]) => cells.every((c) => c.trim() === '')

/**
 * The header row: the first of the first 50 rows with a code column (`guessColumnRoles`), at
 * least two cells and a short code cell, so a one-cell title such as "Exclusion Code List"
 * does not count. With no such row, the first non-blank row. The non-blank rows above the
 * header are the title. Returns -1 for an empty table.
 */
function findHeader(rows: readonly { cells: string[] }[]): {
  index: number
  title: string[]
} {
  const isHeader = (cells: string[]) => {
    const codeAt = guessColumnRoles(cells).indexOf('code')
    const filled = cells.filter((c) => c.trim() !== '').length
    return codeAt >= 0 && filled >= 2 && (cells[codeAt] ?? '').trim().length <= MAX_HEADER_CELL
  }
  let index = rows.slice(0, HEADER_SEARCH_ROWS).findIndex((r) => isHeader(r.cells))
  if (index < 0) index = rows.findIndex((r) => !isBlank(r.cells))
  const title = rows
    .slice(0, Math.max(index, 0))
    .filter((r) => !isBlank(r.cells))
    .map((r) =>
      r.cells
        .map((c) => c.trim())
        .filter((c) => c !== '')
        .join(' '),
    )
  return { index, title }
}

/** Title lines as one text, capped as for PDFs. */
const capTitle = (title: string) => title.slice(0, MAX_TITLE_TEXT)

const QUOTE = '"'

/**
 * RFC 4180 style: quoted cells may hold the delimiter, newlines and doubled quotes. One pass
 * over the text, no regular expressions. `findHeader` picks the header record.
 */
export function parseDelimited(text: string, delimiter: string, name: string): RawTable {
  return readDelimited(text, delimiter, name).table
}

function readDelimited(
  text: string,
  delimiter: string,
  name: string,
): { table: RawTable; title: string } {
  const records: { cells: string[]; line: number }[] = []
  let cells: string[] = []
  let cellText = ''
  let quoted = false
  let line = 1
  let recordLine = 1

  const endCell = () => {
    cells.push(cellText)
    cellText = ''
    if (cells.length > MAX_COLUMNS)
      throw new ParseError(`${name} has more than ${String(MAX_COLUMNS)} columns.`)
  }
  const endRecord = () => {
    endCell()
    records.push({ cells, line: recordLine })
    if (records.length > MAX_ROWS + 1) {
      throw new ParseError(`${name} has more than ${String(MAX_ROWS)} rows.`)
    }
    cells = []
  }

  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i)
    if (quoted) {
      if (ch === QUOTE) {
        if (text[i + 1] === QUOTE) {
          cellText += QUOTE
          i++
        } else quoted = false
      } else {
        if (ch === '\n') line++
        cellText += ch
      }
    } else if (ch === QUOTE && cellText === '') {
      quoted = true
    } else if (ch === delimiter) {
      endCell()
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      endRecord()
      line++
      recordLine = line
    } else {
      cellText += ch
    }
  }
  if (quoted)
    throw new ParseError(`${name} has an unclosed quote (from line ${String(recordLine)}).`)
  if (cellText !== '' || cells.length > 0) endRecord()

  const { index: headerIndex, title } = findHeader(records)
  const headerRecord = records[headerIndex]
  if (!headerRecord) throw new ParseError(`${name} is empty.`)
  return {
    table: {
      name,
      header: headerRecord.cells.map((c) => c.trim()),
      rows: records
        .slice(headerIndex + 1)
        .map((r): RawRow => ({ cells: r.cells, locator: `row ${String(r.line)}` })),
      ...(title.length > 0 && { titleRows: title.length }),
    },
    title: title.join(' '),
  }
}

/** A delimited file or paste as a parse result, with the lines above the header as title. */
function delimitedResult(text: string, delimiter: string, name: string): ParseResult {
  const { table, title } = readDelimited(text, delimiter, name)
  const titleText = capTitle(title)
  return { tables: [table], ...(titleText !== '' && { titleText }) }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

function cellText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

/** An array of objects with any keys; the column mapping decides which key is what. */
export function parseJson(text: string, name: string): RawTable {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new ParseError(`${name} is not valid JSON.`)
  }
  if (!Array.isArray(data) || !data.every(isRecord)) {
    throw new ParseError(`${name} must be an array of objects, one per code.`)
  }
  if (data.length > MAX_ROWS)
    throw new ParseError(`${name} has more than ${String(MAX_ROWS)} rows.`)
  const header: string[] = []
  const seen = new Set<string>()
  for (const item of data) {
    for (const key of Object.keys(item)) {
      if (!seen.has(key)) {
        seen.add(key)
        header.push(key)
      }
    }
  }
  if (header.length > MAX_COLUMNS) {
    throw new ParseError(`${name} has more than ${String(MAX_COLUMNS)} keys.`)
  }
  return {
    name,
    header,
    rows: data.map((item, i) => ({
      cells: header.map((key) => cellText(item[key])),
      locator: `item ${String(i + 1)}`,
    })),
  }
}

/** A cell as the text a reader sees. Dates become `YYYY-MM-DD`. */
function xlsxCellText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return cellText(value)
}

/**
 * Every sheet of a workbook, one table each. Numbers stay as the text in the cell ("0").
 * `findHeader` picks each sheet's header row; `titles` are the lines above it, sheet by sheet.
 */
export async function parseXlsx(
  bytes: Uint8Array,
  name: string,
): Promise<{ tables: RawTable[]; titles: string[] }> {
  let sheets: Awaited<ReturnType<typeof readXlsxFile<string>>>
  try {
    sheets = await readXlsxFile<string>(new Uint8Array(bytes).buffer, {
      parseNumber: (text) => text,
      trim: false,
    })
  } catch {
    throw new ParseError(`${name} is not a readable Excel workbook.`)
  }
  const tables: RawTable[] = []
  const titles: string[] = []
  for (const { sheet, data } of sheets) {
    if (data.length > MAX_ROWS + 1) {
      throw new ParseError(`Sheet “${sheet}” has more than ${String(MAX_ROWS)} rows.`)
    }
    const rows = data.map((row, i) => ({
      cells: row.map(xlsxCellText),
      line: i + 1,
    }))
    const { index: headerIndex, title } = findHeader(rows)
    const headerRow = rows[headerIndex]
    if (!headerRow) continue // An empty sheet.
    if (headerRow.cells.length > MAX_COLUMNS) {
      throw new ParseError(`Sheet “${sheet}” has more than ${String(MAX_COLUMNS)} columns.`)
    }
    tables.push({
      name: sheet,
      header: headerRow.cells.map((c) => c.trim()),
      rows: rows
        .slice(headerIndex + 1)
        .map((r): RawRow => ({ cells: r.cells, locator: `${sheet} row ${String(r.line)}` })),
      ...(title.length > 0 && { titleRows: title.length }),
    })
    titles.push(title.join(' '))
  }
  if (tables.length === 0) throw new ParseError(`${name} has no sheets with data.`)
  return { tables, titles }
}

/** A pasted table's part name: the name given, trimmed and cut to the draft's limit. */
export function pastedTableName(name = ''): string {
  const trimmed = name.trim().slice(0, MAX_PART_NAME).trim()
  return trimmed === '' ? 'Pasted table' : trimmed
}

/** Text from bytes; TextDecoder drops a UTF-8 byte-order mark. */
const decode = (bytes: Uint8Array) => new TextDecoder('utf-8').decode(bytes)

export function parseSource(input: ParseInput): Promise<ParseResult> {
  return Promise.resolve().then(async (): Promise<ParseResult> => {
    if (input.kind === 'paste')
      return delimitedResult(input.text, '\t', pastedTableName(input.name))
    if (input.textOnly) return { tables: [], pageTexts: await extractText(input) }
    switch (fileTypeFromName(input.name)) {
      case 'csv':
        return delimitedResult(decode(input.bytes), ',', input.name)
      case 'txt':
        return delimitedResult(decode(input.bytes), '\t', input.name)
      case 'json':
        return { tables: [parseJson(decode(input.bytes), input.name)] }
      case 'pdf': {
        // pdf.js is large: load it only when a PDF is read.
        const { parsePdf } = await import('./pdf')
        const { tables, wrap, titleText } = await parsePdf(
          input.bytes,
          input.name,
          input.wrap ?? 'auto',
        )
        return { tables, pdfWrap: wrap, titleText }
      }
      case 'xlsx': {
        const { tables, titles } = await parseXlsx(input.bytes, input.name)
        return { tables, tableTitles: titles.map(capTitle) }
      }
      case null:
        throw new ParseError('Use a CSV, JSON, text, Excel or PDF file.')
    }
  })
}
