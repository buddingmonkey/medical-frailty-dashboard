// Writes a small workbook for tests: one sheet per entry, every cell an inline string. An .xlsx
// is a zip of XML (as in make-title-block-xlsx.py); fflate zips it.
import { strToU8, zipSync } from 'fflate'

export interface XlsxSheetSpec {
  name: string
  rows: string[][]
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const PKG_RELS = 'http://schemas.openxmlformats.org/package/2006/relationships'
const DOC_RELS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const column = (i: number) => String.fromCharCode(65 + i)

function sheetXml(rows: string[][]): string {
  const body = rows
    .map((row, r) => {
      const cells = row
        .map((v, c) =>
          v === ''
            ? ''
            : `<c r="${column(c)}${String(r + 1)}" t="inlineStr"><is><t>${escape(v)}</t></is></c>`,
        )
        .join('')
      return `<row r="${String(r + 1)}">${cells}</row>`
    })
    .join('')
  return `${XML}<worksheet xmlns="${MAIN}"><sheetData>${body}</sheetData></worksheet>`
}

export function makeXlsx(sheets: XlsxSheetSpec[]): Uint8Array<ArrayBuffer> {
  const n = sheets.map((_, i) => String(i + 1))
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
      `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        n
          .map(
            (i) =>
              `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
          )
          .join('') +
        `</Types>`,
    ),
    '_rels/.rels': strToU8(
      `${XML}<Relationships xmlns="${PKG_RELS}">` +
        `<Relationship Id="rId1" Type="${DOC_RELS}/officeDocument" Target="xl/workbook.xml"/>` +
        `</Relationships>`,
    ),
    'xl/workbook.xml': strToU8(
      `${XML}<workbook xmlns="${MAIN}" xmlns:r="${DOC_RELS}"><sheets>` +
        sheets
          .map(
            (s, i) =>
              `<sheet name="${escape(s.name)}" sheetId="${n[i] ?? ''}" r:id="rId${n[i] ?? ''}"/>`,
          )
          .join('') +
        `</sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      `${XML}<Relationships xmlns="${PKG_RELS}">` +
        n
          .map(
            (i) =>
              `<Relationship Id="rId${i}" Type="${DOC_RELS}/worksheet" Target="worksheets/sheet${i}.xml"/>`,
          )
          .join('') +
        `</Relationships>`,
    ),
  }
  sheets.forEach((s, i) => {
    files[`xl/worksheets/sheet${String(i + 1)}.xml`] = strToU8(sheetXml(s.rows))
  })
  return new Uint8Array(zipSync(files))
}
