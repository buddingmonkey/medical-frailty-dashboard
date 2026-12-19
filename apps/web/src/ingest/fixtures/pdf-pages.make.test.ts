import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, it } from 'vitest'

import { extractPdfPages } from '../pdf'

// Writes the real-page snapshots used by pdf-layout.fixtures.test.ts. Skipped unless
// PDF_SOURCE_DIR holds the state PDFs (docs/sources.md) under these names:
//   PDF_SOURCE_DIR=~/pdfs pnpm test pdf-pages.make
// A file missing from the folder is skipped, so one batch can be written at a time (the
// 2026-12-16 batch uses the upper-case names). Each snapshot keeps only the text runs of the
// chosen pages, so no PDF is committed.

const SOURCES = [
  // Attachment A: header on page 1, columns move on page 2, wrapped text above the code.
  { file: 'ga-a.pdf', out: 'ga-a', pages: [1, 2] },
  // Attachment B (page 1 for the header): a row with no code at the foot of page 60;
  // centered codes on page 151.
  { file: 'ga-b.pdf', out: 'ga-b', pages: [1, 4, 60, 61, 151] },
  // Two-line header, wrapped text below the code, runs that hold two cells, overflow.
  { file: 'la.pdf', out: 'la', pages: [1, 2, 6, 13, 48, 60, 62, 73] },
  // Title lines, a page that starts mid-row, mixed alignment (page 4), truncated ranges.
  { file: 'mt.pdf', out: 'mt', pages: [1, 2, 4, 7] },
  // Contents page, chapter titles, page footers, the CPT/HCPCS table on the last page.
  { file: 'ne.pdf', out: 'ne', pages: [1, 2, 294, 295] },
  // 2026-12-16 batch.
  // "CODE - DESCRIPTION" lines with no header row; a title line on every page.
  { file: 'MA.pdf', out: 'ma', pages: [1, 2, 154] },
  // A three-part footer on every page; the procedure table starts on page 137.
  { file: 'MI.pdf', out: 'mi', pages: [1, 2, 137, 142] },
  // Section headings above a repeated header: two sections on page 2, a heading at the foot of
  // page 393 whose second line opens page 394, headings at the top of 410 and 466, a page
  // (505) that starts with ICD-10-PCS codes, and a heading under T1012 on page 506.
  { file: 'UT.pdf', out: 'ut', pages: [1, 2, 393, 394, 410, 466, 505, 506] },
  // Codes wrapped inside the code cell (GA-A 17, 30); a line-end hyphen printed as a run of its
  // own (GA-B 22); a header that takes the first row's wrapped text (GA-B 73, 145, 182); a cell
  // printed as two touching runs (GA-B 303).
  { file: 'GA-A.pdf', out: 'ga-a-2026-12', pages: [1, 17, 30] },
  { file: 'GA-B.pdf', out: 'ga-b-2026-12', pages: [1, 22, 73, 145, 182, 303] },
  // A header on three lines, with labels above and below the others; rows centred on the code;
  // a range wrapped in its code cell, centred too (page 4).
  { file: 'MT.pdf', out: 'mt-2026-12', pages: [1, 2, 3, 4] },
  // Header cells printed as one run; pages 3 and 41 shift a column left.
  { file: 'NV.pdf', out: 'nv', pages: [1, 2, 3, 41] },
  // Centred code columns (6), footers and a page header (every page), HCPCS descriptions
  // wrapped above and below the code (68), the CPT header under a note (73), revenue rows (90).
  { file: 'ME.pdf', out: 'me', pages: [2, 3, 6, 68, 72, 73, 90] },
  // Descriptions centred on the code: half the text above the code line, half below (page 2
  // for the header).
  { file: 'UT.pdf', out: 'ut-centred', pages: [2, 386, 388] },
  // 2026-12-19: the CPT/HCPCS page (321) has a header with one cell fewer than its body, and
  // codes printed at the right edge of their cell (page 2 for the header, 320 the page before).
  { file: 'NE.pdf', out: 'ne-2026-12', pages: [2, 320, 321] },
]

const dir = process.env['PDF_SOURCE_DIR'] ?? ''
const round = (n: number) => Math.round(n * 100) / 100

const present = SOURCES.filter(({ file }) => dir !== '' && existsSync(join(dir, file)))

describe.skipIf(present.length === 0)('PDF page snapshots', () => {
  it.each(present)('writes $out', async ({ file, out, pages }) => {
    const all = await extractPdfPages(new Uint8Array(readFileSync(join(dir, file))), file)
    const fonts: string[] = []
    const fontIndex = (font: string) => {
      if (!fonts.includes(font)) fonts.push(font)
      return fonts.indexOf(font)
    }
    const snapshot = {
      source: file,
      pages: all
        .filter((p) => pages.includes(p.page))
        .map((p) => ({
          page: p.page,
          items: p.items.map((it) => [
            it.text,
            round(it.x),
            round(it.y),
            round(it.width),
            round(it.height),
            fontIndex(it.font),
          ]),
        })),
    }
    const json = JSON.stringify({ ...snapshot, fonts })
    writeFileSync(join(import.meta.dirname, `pdf-pages-${out}.json`), `${json}\n`)
  })
})
