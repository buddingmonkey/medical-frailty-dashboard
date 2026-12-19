import { guessColumnRoles, headerKey, MAX_COLUMNS, MAX_ROWS, type RawTable } from '@mfcd/shared'

import { MAX_TITLE_TEXT } from './limits'
import { ParseError } from './parse-error'

// Rebuilds tables from the text positions in a PDF (docs/ingestion.md, "PDF adapter").
// Pure: pdf.ts extracts the text items, this file turns them into rows.

/** One run of text as pdf.js places it. `y` is the baseline, in points from the page top. */
export interface PdfTextItem {
  text: string
  x: number
  y: number
  width: number
  height: number
  font: string
}

export interface PdfPageText {
  page: number
  items: PdfTextItem[]
}

/**
 * Where a wrapped cell's extra lines sit, relative to the line with the code. Excel prints
 * cells bottom-aligned by default ("above": GA, NE); LA's file is top-aligned ("below").
 * Centred cells put the code line between a neighbour's wrapped lines ("center": MT's
 * December list, ME, UT): each extra line goes to the code line nearest it.
 */
export type WrapDirection = 'above' | 'below' | 'center'

export interface PdfLayoutOptions {
  name: string
  wrap: WrapDirection | 'auto'
}

export interface PdfLayoutResult {
  tables: RawTable[]
  /** The direction used: the one asked for, or the one detected. */
  wrap: WrapDirection
  /** Text before the first table (title lines, a contents page), for the state-name check. */
  titleText: string
}

/** Header runs closer than this many heights are one header cell ("Code" "Type"). */
const WORD_GAP = 0.5
/** The header is in the first lines of a page (after any title), above the first code. */
const HEADER_SEARCH_LINES = 10
/** At most this many header lines below the first (LA's "Code / Designation"). */
const MAX_HEADER_CONTINUATION = 2
const PAGE_NUMBER = /^(page\s+)?\d+(\s+of\s+\d+)?$/i
/** Page headers and footers are looked for in this many lines at the top and the foot. */
const EDGE_LINES = 3
/** A section heading has at most this many lines (UT: the name, then the pairing line). */
const MAX_HEADING_LINES = 3
/** A line "CODE - DESCRIPTION" in a list with no header row (MA). */
const CODE_DASH = /^([A-Z0-9][A-Z0-9.*]{2,9}) [-–] (\S.*)$/
/** Lines of a headerless list from the first "CODE - DESCRIPTION" line on that must match. */
const CODE_LIST_SHARE = 0.8
/** A code cell that ends like this continues on the next line ("33927, 33928,"). */
const CODE_JOINER = /([,\-–]|\band)$/i
/** The end of a code wrapped in its cell (GA-A "C50.01" / "1"): too short to be a code. */
const CODE_TAIL = /^[0-9A-Z]{1,2}$/

/** A run of text on a line. Runs are never merged across columns: MT's truncated
 * `L89.500-L89` ends 1 pt before the next column starts. */
interface Run {
  text: string
  x: number
  end: number
  height: number
  font: string
}

interface Line {
  y: number
  height: number
  runs: Run[]
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? 0
}

/** Header cells: runs closer than a word gap are one cell. */
function headerCells(runs: Run[]): { text: string; x: number; end: number }[] {
  const cells: { text: string; x: number; end: number }[] = []
  for (const run of runs) {
    const last = cells.at(-1)
    if (last && run.x - last.end < WORD_GAP * run.height) {
      last.text = joinRuns(last.text, last.end, run)
      last.end = Math.max(last.end, run.end)
    } else cells.push({ text: run.text, x: run.x, end: run.end })
  }
  return cells
}

/** Runs of one cell: a space unless the runs touch ("E1229" "-"). */
const joinRuns = (text: string, end: number, run: Run) =>
  run.x - end > 0.15 * run.height ? `${text} ${run.text}` : text + run.text

/** Clusters items by baseline: items within half a text height share a line. */
/**
 * A page as plain text for an AI assistant (docs/ingestion.md, "AI cleanup"): lines top to
 * bottom, the text runs of a line three spaces apart so cells stay apart.
 */
export function pageText(page: PdfPageText): string {
  return toLines(page.items)
    .map((line) => line.runs.map((r) => r.text).join('   '))
    .join('\n')
}

function toLines(items: PdfTextItem[]): Line[] {
  const visible = items
    .map((it) => ({ ...it, text: it.text.trim(), height: Math.max(it.height, 1) }))
    .filter((it) => it.text !== '')
    .sort((a, b) => a.y - b.y)
  const groups: PdfTextItem[][] = []
  for (const it of visible) {
    const group = groups.at(-1)
    const first = group?.[0]
    if (group && first && Math.abs(it.y - first.y) <= 0.5 * Math.min(first.height, it.height)) {
      group.push(it)
    } else groups.push([it])
  }
  return groups.map((group) => ({
    y: group[0]?.y ?? 0,
    height: median(group.map((it) => it.height)),
    runs: group
      .map((it) => ({
        text: it.text,
        x: it.x,
        end: it.x + it.width,
        height: it.height,
        font: it.font,
      }))
      .sort((a, b) => a.x - b.x),
  }))
}

/**
 * A run that starts where the one before it ends. pdf.js splits a cell's text where the
 * printer changed its spacing (GA-B page 303 "ICD-1" "0-CM") or prints a line-end hyphen as a
 * run of its own (GA-B "self" "-"). But a cell clipped at its column edge touches the next
 * cell too (MT September "… residual, ot" "F20.0"), so touching alone does not join them.
 */
const touches = (run: Run, before: Run | undefined) =>
  before !== undefined &&
  run.x - before.end <= 0.1 * Math.min(run.height, before.height) &&
  run.x - before.end >= -run.height

/** Starts like a code: ICD-10 (`F25`, `Z99.12`), HCPCS (`J7500`) or CPT/revenue digits. */
const CODE_LIKE = /^([A-Z]\d[0-9A-Z]|\d{3})/

/** An ICD-10-PCS code (`HZ48ZZZ`): 7 characters without I or O, at least one a digit. */
const PCS_LIKE = /^(?=\D*\d)[0-9A-HJ-NP-Z]{7}$/

const hasCodeLike = (line: Line) =>
  line.runs.some((r) => CODE_LIKE.test(r.text) || PCS_LIKE.test(r.text))

/** Two or more cells, one of them naming a code column. */
const isHeaderLine = (line: Line) => {
  const cells = headerCells(line.runs)
  return cells.length >= 2 && guessColumnRoles(cells.map((c) => c.text)).includes('code')
}

const isPageNumber = (line: Line) =>
  line.runs.length === 1 && PAGE_NUMBER.test(line.runs[0]?.text ?? '')

interface HeaderCell {
  text: string
  x: number
  end: number
}

interface PageHeader {
  /** Header cells, left to right, with the x-range of their text. */
  cells: HeaderCell[]
  /** Index of the first header line (lines above it are a title). */
  index: number
  /** Index of the first line below the header. */
  bodyStart: number
  /** Text height of the header line. */
  height: number
  /** Runs on the header line that are not the header: the first row's text (GA-B page 182). */
  rest: Line | null
}

/**
 * Adds a line of header text to the cells: a run goes to the cell it overlaps, or is a cell
 * of its own (MT's "IFC Category", printed below the header line and left of the others).
 */
function addHeaderLine(cells: HeaderCell[], line: Line, above: boolean): void {
  for (const run of line.runs) {
    const cell = cells.find((c) => run.x < c.end && run.end > c.x)
    if (cell) {
      cell.text = above ? `${run.text} ${cell.text}` : `${cell.text} ${run.text}`
      cell.x = Math.min(cell.x, run.x)
      cell.end = Math.max(cell.end, run.end)
    } else cells.push({ text: run.text, x: run.x, end: run.end })
  }
  cells.sort((a, b) => a.x - b.x)
}

/** The font of most runs on a line. */
function mainFont(line: Line): string {
  const counts = new Map<string, number>()
  for (const r of line.runs) counts.set(r.font, (counts.get(r.font) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
}

/**
 * The header: the line naming a code column above the first line with a code (GA data lines
 * say "ICD-10-CM"); if there are more, the one with the most cells (ME prints a note "CPT
 * Codes … preceding characters are included." above the header). With it go lines in its
 * font and without codes: one just above it, closer than a line height (MT's "Medically
 * Frail"), and up to two just below it (LA's "Designation", MT's "IFC Category").
 *
 * A page can print the first row's wrapped text in the header's font right under it (GA-B
 * page 73), or on the header's own line in the body font (page 182). When the table so far
 * has the header `key`, the reading that matches it wins, and the rest is body text.
 */
function findHeader(lines: Line[], key?: string): PageHeader | null {
  const firstCode = lines.findIndex(hasCodeLike)
  const window = lines.slice(0, Math.min(HEADER_SEARCH_LINES, firstCode < 0 ? Infinity : firstCode))
  let index = -1
  window.forEach((candidate, i) => {
    const best = window[index]
    const width = (l: Line) => headerCells(l.runs).length
    if (isHeaderLine(candidate) && (!best || width(candidate) > width(best))) index = i
  })
  const line = lines[index]
  if (index < 0 || !line) return null
  const fonts = new Set(line.runs.map((r) => r.font))
  const isHeaderText = (other: Line | undefined): other is Line =>
    other !== undefined && !hasCodeLike(other) && other.runs.every((r) => fonts.has(r.font))
  const above = lines[index - 1]
  const top = isHeaderText(above) && line.y - above.y < line.height ? index - 1 : index
  const below: Line[] = []
  let previousY = line.y
  for (let i = index + 1; i <= index + MAX_HEADER_CONTINUATION; i++) {
    const next = lines[i]
    if (!isHeaderText(next) || next.y - previousY > 2 * line.height) break
    below.push(next)
    previousY = next.y
  }
  const font = mainFont(line)
  const own = line.runs.filter((r) => r.font === font)
  const readings: { runs: Run[]; below: number }[] = []
  for (const runs of own.length < line.runs.length ? [line.runs, own] : [line.runs]) {
    for (let n = below.length; n >= 0; n--) readings.push({ runs, below: n })
  }
  const build = ({ runs, below: n }: { runs: Run[]; below: number }): PageHeader => {
    const cells = headerCells(runs)
    if (top < index && above) addHeaderLine(cells, above, true)
    for (const next of below.slice(0, n)) addHeaderLine(cells, next, false)
    const rest = line.runs.filter((r) => !runs.includes(r))
    return {
      cells,
      index: top,
      bodyStart: index + 1 + n,
      height: line.height,
      rest: rest.length > 0 ? { ...line, runs: rest } : null,
    }
  }
  const all = readings.map(build)
  const matching = all.find((h) => headerKey(h.cells.map((c) => c.text)) === key)
  return matching ?? all[0] ?? null
}

function nearest<T>(values: T[], target: number, position: (v: T) => number): T | undefined {
  let best: T | undefined
  let bestDistance = Infinity
  for (const v of values) {
    const d = Math.abs(position(v) - target)
    if (d < bestDistance) {
      best = v
      bestDistance = d
    }
  }
  return best
}

/** Where a page's columns are: the start of each, and the centre of a centred one. */
interface Columns {
  starts: number[]
  /** The centre of the text in a centred column (ME), or null for a left-aligned one. */
  centres: (number | null)[]
}

const centreOf = (run: Run) => (run.x + run.end) / 2

/** Groups runs whose `position` is within `tolerance` of the group's first run. */
function clusterRuns(runs: Run[], position: (run: Run) => number, tolerance: number): Run[][] {
  const sorted = [...runs].sort((a, b) => position(a) - position(b))
  const clusters: Run[][] = []
  let first = -Infinity
  for (const run of sorted) {
    const last = clusters.at(-1)
    if (last && position(run) - first <= tolerance) last.push(run)
    else {
      clusters.push([run])
      first = position(run)
    }
  }
  return clusters
}

/** A centred column is seen on at least this share of a page's lines (and 3). */
const CENTRED_SHARE = 0.2

/**
 * Where each column's text is on this page. Left-aligned cells start at the column edge, so
 * the starts of the runs cluster there; centred cells (ME prints from Excel with centred
 * columns) have centres that cluster instead, and starts that spread. The `count` clusters
 * seen on the most lines win; a run counts for one cluster only. Ties go to the cluster
 * nearest a reference column (the header, or the page before). Headers can be centered (LA),
 * so they only break ties, or place columns when the page has too few clusters.
 *
 * Runs that start inside a header cell's text and end before the next header cell starts are
 * in that cell's column, not a column of their own: NE page 321 prints some codes at the right
 * edge of the code cell, under "Diagnosis code / CPT/HCPC code", and leaves "Condition title"
 * empty, so that cluster would otherwise take the empty column's place.
 */
function columnLayout(
  body: Line[],
  count: number,
  reference: number[],
  header: HeaderCell[],
): Columns {
  // A run that touches the one before it continues that one's cell, so it is not a column.
  const runs = body.flatMap((line) => line.runs.filter((r, i) => !touches(r, line.runs[i - 1])))
  const leftClusters = clusterRuns(runs, (r) => r.x, 3)
  // Only where the column's other text starts with the header: a centred header (LA) starts
  // right of its data, so its text can sit over the start of the next column's data.
  const insideHeaderCell = (members: Run[]) =>
    header.some((cell, i) => {
      const next = header[i + 1]?.x ?? Infinity
      return (
        leftClusters.some((c) => c !== members && Math.abs((c[0]?.x ?? Infinity) - cell.x) <= 3) &&
        members.every(
          (r) => r.x > cell.x + r.height && r.x < cell.end && r.end <= next + 0.5 * r.height,
        )
      )
    })
  const candidates = [
    ...leftClusters.map((members) => ({
      members,
      start: members[0]?.x ?? 0,
      centre: null as number | null,
    })),
    ...clusterRuns(runs, centreOf, 2)
      .filter((members) => {
        const xs = members.map((r) => r.x)
        return (
          Math.max(...xs) - Math.min(...xs) > 3 &&
          members.length >= Math.max(3, CENTRED_SHARE * body.length)
        )
      })
      .map((members) => ({
        members,
        start: Math.min(...members.map((r) => r.x)),
        centre: median(members.map(centreOf)),
      })),
  ]
  const distance = (x: number) => Math.min(Infinity, ...reference.map((r) => Math.abs(r - x)))
  candidates.sort(
    (a, b) =>
      b.members.length - a.members.length ||
      distance(a.start) - distance(b.start) ||
      a.start - b.start,
  )
  const claimed = new Set<Run>()
  const chosen: typeof candidates = []
  for (const candidate of candidates) {
    if (chosen.length === count) break
    if (insideHeaderCell(candidate.members)) continue
    const taken = candidate.members.filter((r) => claimed.has(r)).length
    if (taken > candidate.members.length / 2) continue
    chosen.push(candidate)
    for (const r of candidate.members) claimed.add(r)
  }
  chosen.sort((a, b) => a.start - b.start)
  const layout: Columns = {
    starts: chosen.map((c) => c.start),
    centres: chosen.map((c) => c.centre),
  }
  if (chosen.length === count || reference.length !== count) return layout
  // Too few clusters (a column empty on this page): place each at the nearest reference.
  const starts: number[] = [...reference]
  const centres: (number | null)[] = reference.map(() => null)
  const free = new Set(reference.keys())
  for (const c of chosen) {
    const index = nearest([...free], c.start, (i) => reference[i] ?? 0)
    if (index === undefined) continue
    starts[index] = c.start
    centres[index] = c.centre
    free.delete(index)
  }
  // Columns with no text on this page keep a start no text can reach.
  for (const i of free) starts[i] = Infinity
  return { starts, centres }
}

/**
 * Splits a run that holds two cells. LA's printer joined a cell to the next one when they were
 * close: a description and its code ("… AGONIST/5HT M H7X"), or a designation and its
 * description ("0 Bronchiectasis"). The split is at the space nearest the column edge, placing
 * characters by the run's average width, and only if the next column is empty on this line
 * and the split leaves a code on the right or one word on the left. LA descriptions also
 * overflow under the code column (clipped on paper); those stay whole.
 */
function splitRun(run: Run, starts: number[], taken: Set<number>): Run[] {
  const column = starts.findIndex((s) => s > run.x + 0.5 * run.height && s < run.end)
  const edge = starts[column]
  if (edge === undefined || taken.has(column)) return [run]
  const perChar = (run.end - run.x) / run.text.length
  // A code printed straight after the cell before it, with no space (NV "… descriptor.61607").
  const glued = /[.;:)]([A-Z0-9][A-Z0-9.*]{2,9})$/.exec(run.text)?.[1]
  const gluedAt = run.text.length - (glued?.length ?? 0)
  const gluedX = run.x + gluedAt * perChar
  if (
    glued &&
    CODE_LIKE.test(glued) &&
    Math.abs(gluedX - edge) <= Math.max(3 * perChar, run.height)
  ) {
    return [
      { ...run, text: run.text.slice(0, gluedAt), end: gluedX },
      { ...run, text: glued, x: Math.max(gluedX, edge) },
    ]
  }
  let space = -1
  let bestDistance = 1.5 * perChar
  for (let i = 0; i < run.text.length; i++) {
    if (run.text[i] !== ' ') continue
    const distance = Math.abs(run.x + (i + 1) * perChar - edge)
    if (distance <= bestDistance) {
      space = i
      bestDistance = distance
    }
  }
  // A code near the edge is split off even if the estimate lands a word early.
  const last = run.text.lastIndexOf(' ')
  const lastWordX = run.x + (last + 1) * perChar
  if (last > 0 && CODE_LIKE.test(run.text.slice(last + 1))) {
    if (Math.abs(lastWordX - edge) <= Math.max(3 * perChar, run.height)) space = last
  }
  if (space < 0) return [run]
  const left = run.text.slice(0, space).trimEnd()
  const right = run.text.slice(space + 1).trimStart()
  const splits = right !== '' && (!left.includes(' ') || (space === last && CODE_LIKE.test(right)))
  if (left === '' || !splits) return [run]
  const at = run.x + (space + 1) * perChar
  return [
    { ...run, text: left, end: at - perChar },
    { ...run, text: right, x: Math.max(at, edge) },
  ]
}

/** A body column starts on at least this share of a page's lines to split a header run. */
const HEADER_SPLIT_SHARE = 0.5

/**
 * Splits a header run that holds two header cells (NV prints "Code DesignationMedical Frailty
 * Category" as one run). A left-aligned header starts where its data does; if the data also
 * starts a column inside the run, the run splits at the word boundary nearest that column:
 * after a space, or between a lower- and an upper-case letter. Characters are placed by the
 * run's average width.
 */
function splitHeaderCells(cells: HeaderCell[], body: Line[], height: number): HeaderCell[] {
  const runs = body.flatMap((line) => line.runs.filter((r, i) => !touches(r, line.runs[i - 1])))
  const strong = clusterRuns(runs, (r) => r.x, 3)
    .filter((c) => c.length >= Math.max(2, HEADER_SPLIT_SHARE * body.length))
    .map((c) => c[0]?.x ?? 0)
  return cells.flatMap((cell) => {
    if (!strong.some((x) => Math.abs(x - cell.x) <= 3)) return [cell]
    const parts: HeaderCell[] = []
    let rest = cell
    const perChar = (cell.end - cell.x) / cell.text.length
    for (const x of strong.filter((s) => s > cell.x + height && s < cell.end - height)) {
      const want = (x - rest.x) / perChar
      let at = -1
      for (let i = 1; i < rest.text.length; i++) {
        const boundary =
          (rest.text[i - 1] === ' ' && rest.text[i] !== ' ') ||
          /\p{Ll}\p{Lu}/u.test(rest.text.slice(i - 1, i + 1))
        if (
          boundary &&
          Math.abs(i - want) <= 2 &&
          (at < 0 || Math.abs(i - want) < Math.abs(at - want))
        ) {
          at = i
        }
      }
      if (at < 0) continue
      parts.push({ text: rest.text.slice(0, at).trimEnd(), x: rest.x, end: rest.x + at * perChar })
      rest = { text: rest.text.slice(at).trimStart(), x, end: rest.end }
    }
    return [...parts, rest]
  })
}

/** The column a run starts in: the last one that starts at or before it. */
function columnOf(x: number, height: number, starts: number[]): number {
  let column = 0
  starts.forEach((start, i) => {
    if (start <= x + 0.5 * height) column = i
  })
  return column
}

/**
 * The cells of a line: each run goes to the last column that starts at or before it, or to
 * the centred column it is centred in. A run that touches the one before it and starts left
 * of its column stays with that one ("self" "-" ends a GA description, near "Yes").
 */
function toCells(line: Line, { starts, centres }: Columns): string[] {
  const cells = starts.map(() => '')
  const ends = starts.map(() => -Infinity)
  const place = (run: Run) => {
    const centred = centres.findIndex(
      (c) => c !== null && Math.abs(c - centreOf(run)) <= 0.5 * run.height,
    )
    return centred >= 0 ? centred : columnOf(run.x, run.height, starts)
  }
  const taken = new Set(line.runs.map(place))
  let before: Run | undefined
  let previous = -1
  for (const run of line.runs.flatMap((r) => splitRun(r, starts, taken))) {
    let column = place(run)
    if (previous >= 0 && touches(run, before) && run.x < (starts[column] ?? -Infinity)) {
      column = previous
    }
    const text = cells[column] ?? ''
    cells[column] = text === '' ? run.text : joinRuns(text, ends[column] ?? -Infinity, run)
    ends[column] = run.end
    before = run
    previous = column
  }
  return cells
}

interface BodyLine {
  page: number
  /** 1-based line number among the table lines on its page. */
  number: number
  y: number
  height: number
  cells: string[]
  first: boolean
  last: boolean
  /** One run of text at the table's left edge, with no code: maybe a section heading (UT). */
  heading: boolean
  text: string
  /** The section heading above the line, in a file printed in sections (UT). */
  section: Section | null
}

/** A section heading: its title line, the lines under it, and the tier it names. */
interface Section {
  title: string
  note: string
  tier: string
}

interface TableDraft {
  header: string[]
  key: string
  firstPage: number
  lastPage: number
  lines: BodyLine[]
}

/** Joins wrapped text: no space after a hyphen that ends a word ("substance-" "induced"). */
function joinText(a: string, b: string): string {
  if (a === '') return b
  if (b === '') return a
  return /\S[-–]$/.test(a) ? a + b : `${a} ${b}`
}

const startsLower = (text: string) => /^\p{Ll}/u.test(text)

/** Share of the distance votes each side needs for "center": the extra lines sit close to
 * the code line above them about as often as to the one below. */
const CENTER_SHARE = 0.25
/** Distance votes needed before "center" is considered, and the share of the lines without
 * a code (between two lines on their page) that must give one: in a centred file nearly all
 * do (MT, ME, UT 90% or more); a bottom-aligned file gives some on odd pages (GA-B 3%). */
const CENTER_VOTES = 4
const CENTER_NEAR = 0.6

/** Votes for a wrap direction from the lines that have text but no code. */
function detectWrap(drafts: TableDraft[]): WrapDirection {
  let above = 0
  let below = 0
  // Votes from distance alone: a line much closer to the code line above it, or below it.
  let nearUp = 0
  let nearDown = 0
  let between = 0
  for (const draft of drafts) {
    const code = guessColumnRoles(draft.header).indexOf('code')
    if (code < 0) continue
    const hasCode = (l: BodyLine | undefined) => (l?.cells[code] ?? '') !== ''
    draft.lines.forEach((line, i) => {
      if (hasCode(line)) return
      // Excel does not split a row across pages.
      if (line.first) above++
      if (line.last) below++
      const prev = draft.lines[i - 1]
      const next = draft.lines[i + 1]
      line.cells.forEach((text, c) => {
        if (c === code || text === '') return
        if (startsLower(text)) below++
        if (next && hasCode(next) && startsLower(next.cells[c] ?? '')) above++
      })
      // The line sits closer to the row it belongs to.
      if (prev?.page === line.page && next?.page === line.page) {
        between++
        const up = line.y - prev.y
        const down = next.y - line.y
        const margin = 0.25 * line.height
        if (hasCode(prev) && up < down - margin) {
          below++
          nearUp++
        }
        if (hasCode(next) && down < up - margin) {
          above++
          nearDown++
        }
      }
    })
  }
  const votes = nearUp + nearDown
  const centred =
    votes >= CENTER_VOTES &&
    votes >= CENTER_NEAR * between &&
    Math.min(nearUp, nearDown) >= CENTER_SHARE * votes
  if (centred) return 'center'
  return below > above ? 'below' : 'above'
}

/** Lines with no code longer than this between two codes are not weighed, just split by
 * direction (keeps the search linear on odd files). */
const MAX_WEIGHED_GAP = 12
/** Cost of putting one line on the side the direction does not favor: breaks ties only,
 * unless the admin chose the direction. */
const DIRECTION_TIE = 0.01
const DIRECTION_FORCED = 1000

/**
 * How unlike a real row these lines are, column by column: a value written twice ("Tier 1 …
 * Tier 1 …"), a column most rows have left empty, or a cell that starts mid-sentence.
 */
function rowCost(lines: BodyLine[], code: number, expected: boolean[]): number {
  let cost = 0
  expected.forEach((isExpected, c) => {
    if (c === code) return
    const parts = lines.map((l) => l.cells[c] ?? '').filter((t) => t !== '')
    const first = parts[0]
    if (first === undefined) {
      if (isExpected) cost += 1
      return
    }
    if (startsLower(first)) cost += 1
    if (new Set(parts).size < parts.length) cost += 3
  })
  return cost
}

/** Extra cost of leaving lines as a row with no code: chosen only when joining them to a
 * neighbour would write a value twice (GA-B page 60 "Nonsuicidal self-harm" has no code). */
const ORPHAN_COST = 1.5

type Anchor = [BodyLine, ...BodyLine[]]
/** How a gap splits: lines [0, up) join the row above, [up, down) stand alone, the rest join
 * the row below. */
interface GapSplit {
  up: number
  down: number
}
interface Step {
  cost: number
  split: GapSplit
  from: number
}

/**
 * Groups lines into rows, one per code. The lines with no code between two codes go to the
 * row above, the row below, or (rarely) a row of their own: per gap, the split that makes the
 * rows most row-like wins, because a file can mix top- and bottom-aligned cells (MT does).
 * A row's cost depends on the gaps above and below it, so the splits are chosen for the whole
 * table at once (dynamic programming over the gaps).
 */
function toRows(
  draft: TableDraft,
  wrap: WrapDirection,
  forced: boolean,
  extra: (line: BodyLine) => string[],
): RawTable['rows'] {
  const code = guessColumnRoles(draft.header).indexOf('code')
  const width = draft.header.length
  // Lines whose code cell is the end of the code on the line above ("C50.01" / "1").
  const codeTails = new Set<BodyLine>()
  const merge = (lines: BodyLine[]) =>
    Array.from({ length: width }, (_, c) =>
      lines.reduce((text, line) => {
        const cell = line.cells[c] ?? ''
        return c === code && codeTails.has(line) ? text + cell : joinText(text, cell)
      }, ''),
    )
  const row = (lines: BodyLine[], at: BodyLine) => ({
    cells: [...merge(lines), ...extra(at)],
    locator: `page ${String(at.page)}, line ${String(at.number)}`,
  })
  if (code < 0) return draft.lines.map((line) => row([line], line))
  const filled = (line: BodyLine) => line.cells.filter((text) => text !== '').length
  const onlyCode = (line: BodyLine | undefined) =>
    line?.cells.every((text, c) => c === code || text === '') ?? false

  // Anchors: lines with a code. A code that ends in a comma, hyphen or "and" on a line of its
  // own goes on below ("33927, 33928, 33929,"), past lines without a code if the next code is
  // alone on its line too (MT's centred "L89.500-" / row / "L89.529"). NE's "E09.349," has a
  // description on its line: a stray comma, not a list.
  const anchors: Anchor[] = []
  const gaps: BodyLine[][] = [[]]
  for (const line of draft.lines) {
    const gap = gaps[gaps.length - 1] ?? []
    const cell = line.cells[code] ?? ''
    if (cell === '') {
      gap.push(line)
      continue
    }
    const previous = anchors.at(-1)
    const last = previous?.at(-1)
    const joins = CODE_JOINER.test(previous ? (merge(previous)[code] ?? '') : '')
    if (previous && onlyCode(last) && joins && (gap.length === 0 || onlyCode(line))) {
      previous.push(...gap.splice(0), line)
      continue
    }
    // A code too long for its narrow cell wraps (GA-A "C50.01" / "1"): the end is one or two
    // characters, on the next line, which holds the rest of the row. Both halves can look
    // like codes, so the end must be too short to be one, and the line above must lack cells
    // the end's line has.
    const previousCode = previous ? (merge(previous)[code] ?? '') : ''
    if (
      previous &&
      last &&
      gap.length === 0 &&
      last.page === line.page &&
      CODE_TAIL.test(cell) &&
      CODE_LIKE.test(previousCode) &&
      !previousCode.includes(' ') &&
      filled(last) < filled(line)
    ) {
      codeTails.add(line)
      previous.push(line)
      continue
    }
    anchors.push([line])
    gaps.push([])
  }

  if (anchors.length === 0) return draft.lines.map((line) => row([line], line))

  // Columns that nearly every row fills (tier, category, "Yes/ No"): a row without one is
  // probably missing a line.
  const expected = Array.from({ length: width }, (_, c) => {
    const filled = draft.lines.filter((l) => (l.cells[c] ?? '') !== '').length
    return filled >= 0.9 * anchors.length
  })

  const m = anchors.length
  const gap = (i: number) => gaps[i] ?? []
  /** True if a line of gap i is closer to the code line on that side than to the other. */
  const nearer = (i: number, line: BodyLine, side: 'up' | 'down') => {
    const above = anchors[i - 1]?.at(-1)
    const below = anchors[i]?.[0]
    const up = above?.page === line.page ? line.y - above.y : Infinity
    const down = below?.page === line.page ? below.y - line.y : Infinity
    return side === 'up' ? up < down : down < up
  }
  const splits = (i: number): GapSplit[] => {
    const lines = gap(i)
    const n = lines.length
    // A line joins a row only in the same section (UT: a header ends the row above it), and
    // nothing goes above the first anchor or below the last one (no section there).
    const sectionAbove = anchors[i - 1]?.[0].section
    const sectionBelow = anchors[i]?.[0].section
    const firstOther = lines.findIndex((l) => l.section !== sectionAbove)
    const maxUp = firstOther < 0 ? n : firstOther
    const minDown = lines.findLastIndex((l) => l.section !== sectionBelow) + 1
    if (n > MAX_WEIGHED_GAP && i > 0 && i < m) {
      if (wrap === 'center') {
        const up = Math.min(
          maxUp,
          Math.max(
            0,
            lines.findIndex((l) => !nearer(i, l, 'up')),
          ),
        )
        return [{ up, down: Math.max(up, minDown) }]
      }
      return [
        wrap === 'below'
          ? { up: maxUp, down: Math.max(maxUp, minDown) }
          : { up: Math.min(maxUp, minDown), down: minDown },
      ]
    }
    const options: GapSplit[] = []
    for (let up = 0; up <= maxUp; up++) {
      for (let down = Math.max(up, minDown); down <= n; down++) options.push({ up, down })
    }
    return options
  }
  const tie = forced ? DIRECTION_FORCED : DIRECTION_TIE
  const gapCost = (i: number, { up, down }: GapSplit) => {
    const lines = gap(i)
    const alone = lines.slice(up, down)
    const against =
      wrap === 'center'
        ? lines.slice(0, up).filter((l) => nearer(i, l, 'down')).length +
          lines.slice(down).filter((l) => nearer(i, l, 'up')).length
        : wrap === 'below'
          ? lines.length - down
          : up
    return (
      tie * (against + alone.length) +
      (alone.length > 0 ? ORPHAN_COST + rowCost(alone, code, expected) : 0)
    )
  }
  const rowLines = (j: number, above: GapSplit, below: GapSplit) => [
    ...gap(j).slice(above.down),
    ...(anchors[j] ?? []),
    ...gap(j + 1).slice(0, below.up),
  ]

  // steps[i][s]: the cheapest way to reach split s of gap i, and the split of gap i-1 it came
  // from.
  const options = Array.from({ length: m + 1 }, (_, i) => splits(i))
  const steps: Step[][] = [
    options[0]?.map((split) => ({ cost: gapCost(0, split), split, from: -1 })) ?? [],
  ]
  for (let j = 0; j < m; j++) {
    const previous = steps[j] ?? []
    steps.push(
      (options[j + 1] ?? []).map((split) => {
        let bestStep: Step = { cost: Infinity, split, from: 0 }
        previous.forEach((step, from) => {
          const cost =
            step.cost +
            rowCost(rowLines(j, step.split, split), code, expected) +
            gapCost(j + 1, split)
          if (cost < bestStep.cost) bestStep = { cost, split, from }
        })
        return bestStep
      }),
    )
  }

  // Walk back from the cheapest end, then build the rows in page order.
  const chosen: GapSplit[] = []
  const last = steps[m] ?? []
  let index = last.reduce((b, s, i) => (s.cost < (last[b]?.cost ?? Infinity) ? i : b), 0)
  for (let i = m; i >= 0; i--) {
    const step = steps[i]?.[index]
    chosen[i] = step?.split ?? { up: 0, down: 0 }
    index = step?.from ?? 0
  }
  const rows: RawTable['rows'] = []
  const pushAlone = (i: number) => {
    const split = chosen[i] ?? { up: 0, down: 0 }
    const alone = gap(i).slice(split.up, split.down)
    if (alone[0]) rows.push(row(alone, alone[0]))
  }
  anchors.forEach((anchor, j) => {
    pushAlone(j)
    const none = { up: 0, down: 0 }
    rows.push(row(rowLines(j, chosen[j] ?? none, chosen[j + 1] ?? none), anchor[0]))
  })
  pushAlone(m)
  if (rows.length > MAX_ROWS)
    throw new ParseError(`The PDF has more than ${String(MAX_ROWS)} rows.`)
  return rows
}

const lineText = (line: Line) => line.runs.map((r) => r.text).join(' ')

/** A line's text with its numbers taken out ("Page 3 of 142" and "Page 4 of 142" match). */
const furnitureKey = (line: Line) => lineText(line).replace(/\b\d+\b/g, '#')

/**
 * Drops page headers and footers: a line among the top or bottom lines of a page that
 * repeats, the same apart from its numbers, at the same height on at least half the pages (MI
 * "Rev. 12/8/26 | Page 3 of 142 | SUBJECT TO CHANGE", ME "Version: 1"). The lines between it
 * and the page edge go too (ME prints the section name under its footer). A table header
 * stays: it repeats by design, and starts the table.
 */
function dropPageFurniture(pages: Line[][]): Line[][] {
  if (pages.length < 2) return pages
  const edges = (lines: Line[]) => [
    ...lines.slice(0, EDGE_LINES),
    ...lines.slice(Math.max(EDGE_LINES, lines.length - EDGE_LINES)),
  ]
  const heights = new Map<string, number[]>()
  for (const lines of pages) {
    const keys = new Map(edges(lines).map((line) => [furnitureKey(line), line.y]))
    for (const [key, y] of keys) {
      const ys = heights.get(key)
      if (ys) ys.push(y)
      else heights.set(key, [y])
    }
  }
  const needed = Math.max(2, pages.length / 2)
  const repeats = (line: Line | undefined) => {
    if (!line) return false
    const ys = heights.get(furnitureKey(line)) ?? []
    return ys.filter((y) => Math.abs(y - line.y) <= 2).length >= needed
  }
  return pages.map((lines) => {
    // Not the header, nor lines past it (a footer can name a code column: ME "Code List").
    const header = findHeader(lines)
    let start = 0
    let end = lines.length
    for (let i = 0; i < Math.min(EDGE_LINES, header?.index ?? Infinity, lines.length); i++) {
      if (repeats(lines[i])) start = i + 1
    }
    const first = Math.max(start, header?.bodyStart ?? 0, lines.length - EDGE_LINES)
    for (let i = lines.length - 1; i >= first; i--) {
      if (repeats(lines[i])) end = i
    }
    return lines.slice(start, end)
  })
}

const headerCellsKey = (line: Line) => headerKey(headerCells(line.runs).map((c) => c.text))

/** The table's header again, inside a page (UT prints it under each section heading). */
const isRepeatedHeader = (line: Line, key: string) =>
  !hasCodeLike(line) && isHeaderLine(line) && headerCellsKey(line) === key

/** True if the header repeats below a code on some page: the file is printed in sections. */
function hasInlineHeaders(pages: Line[][]): boolean {
  let key = ''
  for (const lines of pages) {
    const header = findHeader(lines)
    if (header) key = headerKey(header.cells.map((c) => c.text))
    const body = lines.slice(header?.bodyStart ?? 0)
    const firstCode = body.findIndex(hasCodeLike)
    if (firstCode >= 0 && body.slice(firstCode + 1).some((l) => isRepeatedHeader(l, key))) {
      return true
    }
  }
  return false
}

/** One run of text at the table's left edge, with no code: a section heading line can be. */
const isHeadingLine = (line: Line, left: number | undefined) =>
  line.runs.length === 1 &&
  left !== undefined &&
  Math.abs((line.runs[0]?.x ?? Infinity) - left) <= line.height &&
  !hasCodeLike(line) &&
  !isPageNumber(line)

const TIER = /\bTier\s*\d+\b/i

interface HeadingLine {
  text: string
  height: number
}

/**
 * The section a heading starts. Its title is the last line in a larger font than the table
 * (UT "Cancer Tier 2 Diagnoses (ICD-10-CM)"; a title above it, "Qualifying Service Code
 * Types", heads a group of sections). The lines below the title are a note ("In combination
 * with … Services").
 */
function toSection(lines: HeadingLine[], bodyHeight: number): Section | null {
  if (lines.length === 0) return null
  const at = Math.max(
    0,
    lines.findLastIndex((l) => l.height > 1.1 * bodyHeight),
  )
  const title = lines[at]?.text ?? ''
  return {
    title,
    note: lines
      .slice(at + 1)
      .map((l) => l.text)
      .join(' '),
    tier: TIER.exec(title)?.[0] ?? '',
  }
}

/** The columns a table printed in sections gets: the heading, its note, and its tier. */
function sectionColumns(draft: TableDraft): {
  names: string[]
  cells: (line: BodyLine) => string[]
} {
  const sections = draft.lines.flatMap((l) => (l.section ? [l.section] : []))
  const note = sections.some((s) => s.note !== '')
  const tier =
    sections.some((s) => s.tier !== '') && !guessColumnRoles(draft.header).includes('tier')
  const names = ['Section', ...(note ? ['Section note'] : []), ...(tier ? ['Tier'] : [])]
  if (sections.length === 0 || draft.header.length + names.length > MAX_COLUMNS) {
    return { names: [], cells: () => [] }
  }
  return {
    names,
    cells: ({ section }) => [
      section?.title ?? '',
      ...(note ? [section?.note ?? ''] : []),
      ...(tier ? [section?.tier ?? ''] : []),
    ],
  }
}

/**
 * A list with no header row and one "CODE - DESCRIPTION" run per line (MA), read as a
 * Code | Description table if most lines from the first such line on are like that. The lines
 * before it are a title; other lines after it are wrapped descriptions.
 */
function codeListDraft(pages: PdfPageText[], pageLines: Line[][]): TableDraft | null {
  const header = ['Code', 'Description']
  const draft: TableDraft = {
    header,
    key: headerKey(header),
    firstPage: 0,
    lastPage: 0,
    lines: [],
  }
  let matched = 0
  pageLines.forEach((lines, p) => {
    const page = pages[p]?.page ?? p + 1
    let number = 0
    for (const line of lines) {
      if (isPageNumber(line)) continue
      const text = lineText(line)
      const match = CODE_DASH.exec(text)
      const code = match?.[1] ?? ''
      const isCode = CODE_LIKE.test(code)
      if (!isCode && draft.lines.length === 0) continue
      if (isCode) matched++
      if (draft.firstPage === 0) draft.firstPage = page
      draft.lastPage = page
      number++
      const previous = draft.lines.at(-1)
      if (previous?.page === page) previous.last = false
      draft.lines.push({
        page,
        number,
        y: line.y,
        height: line.height,
        cells: isCode ? [code, match?.[2] ?? ''] : ['', text],
        first: number === 1,
        last: true,
        heading: false,
        text,
        section: null,
      })
    }
  })
  if (matched < 3 || matched < CODE_LIST_SHARE * draft.lines.length) return null
  return draft
}

export function rebuildPdfTables(pages: PdfPageText[], options: PdfLayoutOptions): PdfLayoutResult {
  if (pages.every((p) => p.items.every((it) => it.text.trim() === ''))) {
    throw new ParseError(`${options.name} has no text to read. It may be a scanned image.`)
  }
  const printed = pages.map((p) => toLines(p.items))
  const pageLines = dropPageFurniture(printed)
  const sectioned = hasInlineHeaders(pageLines)
  const drafts: TableDraft[] = []
  // Typed up front: assigned in the loop, so TypeScript must not narrow it to null.
  let current = null as TableDraft | null
  let section = null as Section | null
  let reference: number[] = []
  /** The header cells of the current table, as last printed. */
  let headerSpans: HeaderCell[] = []
  let titleText = ''
  const addTitle = (lines: Line[]) => {
    for (const line of lines) {
      if (titleText.length >= MAX_TITLE_TEXT) return
      titleText = `${titleText} ${lineText(line)}`.trim()
    }
  }
  /**
   * The heading above a header: one-run lines at the table's left edge just above it, and, if
   * they reach the page top and the table goes on, such lines at the foot of the table so far
   * (UT page 393 ends with "Neurological Tier 2 …", page 394 starts with its note).
   */
  const headingAbove = (above: Line[], left: number | undefined, sameTable: boolean) => {
    const lines: HeadingLine[] = []
    for (let i = above.length - 1; i >= 0 && lines.length < MAX_HEADING_LINES; i--) {
      const line = above[i]
      if (!line || !isHeadingLine(line, left)) break
      lines.unshift({ text: lineText(line), height: line.height })
    }
    if (!sameTable || lines.length < above.length) return lines
    while (lines.length < MAX_HEADING_LINES && current?.lines.at(-1)?.heading) {
      const last = current.lines.pop()
      if (last) lines.unshift({ text: last.text, height: last.height })
    }
    return lines
  }

  pages.forEach((page, p) => {
    const lines = pageLines[p] ?? []
    const header = findHeader(lines, current?.key)
    if (drafts.length === 0) {
      const top = header ? (lines[header.index]?.y ?? Infinity) : Infinity
      addTitle((printed[p] ?? []).filter((l) => l.y < top))
    }
    const body = [
      ...(header?.rest ? [header.rest] : []),
      ...lines.slice(header?.bodyStart ?? 0),
    ].filter((l) => !isPageNumber(l))
    if (header) {
      if (header.cells.length > MAX_COLUMNS) {
        throw new ParseError(
          `Page ${String(page.page)} has more than ${String(MAX_COLUMNS)} columns.`,
        )
      }
      const cells = splitHeaderCells(header.cells, body, header.height)
      const texts = cells.map((c) => c.text)
      const key = headerKey(texts)
      const heading = sectioned
        ? headingAbove(lines.slice(0, header.index), cells[0]?.x, current?.key === key)
        : []
      if (current?.key !== key) {
        current = { header: texts, key, firstPage: page.page, lastPage: page.page, lines: [] }
        drafts.push(current)
        section = null
        // Centered headers (LA) start right of their data; use the left edge as a fallback.
        reference = cells.map((c) => c.x)
      }
      section = toSection(heading, header.height) ?? section
      headerSpans = cells
    }
    const draft = current
    if (!draft) return // A title or contents page before the first table.
    const repeated = new Set(sectioned ? body.filter((l) => isRepeatedHeader(l, draft.key)) : [])
    const tableLines = body.filter((l) => !repeated.has(l))
    if (tableLines.length === 0) return
    const columns = columnLayout(tableLines, draft.header.length, reference, headerSpans)
    if (columns.starts.every(Number.isFinite)) reference = columns.starts
    draft.lastPage = page.page
    let number = 0
    for (const line of body) {
      if (repeated.has(line)) {
        section = toSection(headingAbove([], line.runs[0]?.x, true), line.height) ?? section
        continue
      }
      number++
      draft.lines.push({
        page: page.page,
        number,
        y: line.y,
        height: line.height,
        cells: toCells(line, columns),
        first: number === 1,
        last: number === tableLines.length,
        heading: isHeadingLine(line, columns.starts[0]),
        text: lineText(line),
        section,
      })
    }
  })

  if (drafts.length === 0) {
    const list = codeListDraft(pages, pageLines)
    if (!list) {
      throw new ParseError(
        `${options.name} has no table header with a code column (such as “Code” or “Diagnosis code”).`,
      )
    }
    drafts.push(list)
    // The title is what comes before the list.
    const first = list.lines[0]
    titleText = ''
    pages.forEach((page, p) => {
      if (first && page.page <= first.page) {
        addTitle((printed[p] ?? []).filter((l) => page.page < first.page || l.y < first.y))
      }
    })
  }
  const wrap = options.wrap === 'auto' ? detectWrap(drafts) : options.wrap
  return {
    wrap,
    titleText: titleText.slice(0, MAX_TITLE_TEXT),
    tables: drafts.map((d) => {
      const extra = sectionColumns(d)
      return {
        name:
          d.firstPage === d.lastPage
            ? `Page ${String(d.firstPage)}`
            : `Pages ${String(d.firstPage)}–${String(d.lastPage)}`,
        header: [...d.header, ...extra.names],
        rows: toRows(d, wrap, options.wrap !== 'auto', extra.cells),
      }
    }),
  }
}
