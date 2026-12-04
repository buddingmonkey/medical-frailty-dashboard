import {
  type CodeSystem,
  type CoverageRebuildRequest,
  coverageRebuildResponseSchema,
  DRAFT_CHUNK,
  type DraftEntry,
  draftBulkEditResponseSchema,
  draftChecksResponseSchema,
  draftEntriesResponseSchema,
  draftSummarySchema,
  type LawCategory,
  parseCodeCell,
  publishResponseSchema,
  suggestionRunPreviewSchema,
} from '@mfcd/shared'
import { env } from 'cloudflare:workers'
import { count, eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { createDb } from '../../db/client'
import {
  datasetVersions,
  entries,
  entryFederalSuggestions,
  entryUnified,
  refCcsr,
  refCodes,
  sourceDocuments,
  states,
} from '../../db/schema'
import { ADMIN, accessToken, call } from '../../test/access-fixtures'
import { seedOverview } from '../../test/overview-fixtures'

// A state list the size of New Hampshire's (~17,000 entries over 7 sheets) through the routes
// the admin screens use: draft, chunks, checks, publish (with the work after it), suggestions,
// Rebuild coverage, then the public state page and downloads. Each step is timed and its D1
// statements counted, so the limits a production request meets (D1 statements per invocation,
// statements per batch, bound parameters) show up here, where miniflare enforces none of them.

const db = createDb(env.DB)

/** Paid Workers: at most 1,000 D1 queries (statements) per invocation. */
const D1_QUERIES_PER_INVOCATION = 1000
/** D1: a row (so one TEXT value) holds at most 2,000,000 bytes. */
const D1_MAX_ROW_BYTES = 2_000_000

/** The built index.html, so the server-rendered pages have a shell to fill. */
const builtIndex: Fetcher = {
  fetch: () =>
    Promise.resolve(
      new Response(
        '<!doctype html><html lang="en"><head><title>App</title>' +
          '<script type="module" src="/assets/index-abc.js"></script></head>' +
          '<body><div id="app"></div></body></html>',
        { headers: { 'content-type': 'text/html; charset=utf-8' } },
      ),
    ),
  connect: () => {
    throw new Error('not used')
  },
}

interface Usage {
  statements: number
  batches: number
  largestBatch: number
  maxParams: number
}

/** `real` with every statement counted, as D1 counts queries for one invocation. */
function countingD1(real: D1Database, usage: Usage): D1Database {
  const prepare = (query: string) => {
    usage.statements++
    const stmt = real.prepare(query)
    return new Proxy(stmt, {
      get(target, prop) {
        const value: unknown = Reflect.get(target, prop)
        if (prop === 'bind') {
          return (...args: unknown[]) => {
            usage.maxParams = Math.max(usage.maxParams, args.length)
            return target.bind(...args)
          }
        }
        if (typeof value !== 'function') return value
        return (value as (...args: unknown[]) => unknown).bind(target)
      },
    })
  }
  const batch = (statements: D1PreparedStatement[]) => {
    usage.batches++
    usage.largestBatch = Math.max(usage.largestBatch, statements.length)
    return real.batch(statements)
  }
  return new Proxy(real, {
    get(target, prop) {
      if (prop === 'prepare') return prepare
      if (prop === 'batch') return batch
      const value: unknown = Reflect.get(target, prop)
      if (typeof value !== 'function') return value
      return (value as (...args: unknown[]) => unknown).bind(target)
    },
  })
}

interface Step {
  step: string
  requests: number
  ms: number
  slowestMs: number
  maxStatements: number
  largestBatch: number
  maxParams: number
}
const steps: Step[] = []

/** One timed admin or public request; the step keeps its worst request. */
async function timed(step: string, path: string, method = 'GET', body?: unknown) {
  const usage: Usage = { statements: 0, batches: 0, largestBatch: 0, maxParams: 0 }
  const started = Date.now()
  const res = await call(path, {
    token: await accessToken(),
    method,
    ...(body === undefined ? {} : { body }),
    vars: { DB: countingD1(env.DB, usage), ASSETS: builtIndex },
  })
  const text = await res.text()
  const ms = Date.now() - started
  if (res.status >= 300) throw new Error(`${method} ${path}: ${String(res.status)} ${text}`)
  const row = steps.find((s) => s.step === step)
  if (row) {
    row.requests++
    row.ms += ms
    row.slowestMs = Math.max(row.slowestMs, ms)
    row.maxStatements = Math.max(row.maxStatements, usage.statements)
    row.largestBatch = Math.max(row.largestBatch, usage.largestBatch)
    row.maxParams = Math.max(row.maxParams, usage.maxParams)
  } else {
    steps.push({
      step,
      requests: 1,
      ms,
      slowestMs: ms,
      maxStatements: usage.statements,
      largestBatch: usage.largestBatch,
      maxParams: usage.maxParams,
    })
  }
  return { text, bytes: new TextEncoder().encode(text).length }
}

// --- New Hampshire's shape, made up deterministically --------------------------------------

const ICD_LETTERS = 'ABCDEFGHIJKLMNOPQRSTVWXYZ'
const NH_CATEGORIES = [
  'Behavioral health',
  'Substance use disorder',
  'Intellectual and developmental disability',
  'Physical disability',
  'Serious and complex medical conditions',
  'Chronic conditions',
]
/** Bumped before the second version: every ICD-10-CM description changes. */
let descriptionEdition = 1
const pad = (n: number, width: number) => String(n).padStart(width, '0')

/** `count` raw codes of one sheet. */
function rawCodes(system: CodeSystem | 'drg_as_cpt', n: number): string[] {
  const out: string[] = []
  for (let i = 0; i < n; i++) {
    switch (system) {
      case 'icd10cm': {
        // A00.0 … Z99.9 over letters, then categories, then one decimal; every 50th a wildcard.
        const letter = ICD_LETTERS[i % ICD_LETTERS.length] ?? 'A'
        const rest = Math.floor(i / ICD_LETTERS.length)
        const base = `${letter}${pad(rest % 100, 2)}`
        out.push(
          i % 50 === 49
            ? `${base}.${String(Math.floor(rest / 100))}*`
            : `${base}.${String(Math.floor(rest / 100))}${String(i % 7)}`,
        )
        break
      }
      case 'cpt':
        out.push(
          i % 100 === 99
            ? `${pad(10000 + i * 2, 5)}-${pad(10001 + i * 2, 5)}`
            : pad(10000 + i * 2, 5),
        )
        break
      case 'drg_as_cpt':
        out.push(`${pad(i, 4)}T`)
        break
      case 'hcpcs':
        out.push(`${'AEGJKL'[i % 6] ?? 'A'}${pad(1000 + i, 4)}`)
        break
      case 'ndc':
        out.push(`${pad(10000 + i, 5)}-${pad(i % 10000, 4)}-${pad(i % 100, 2)}`)
        break
      case 'revenue':
        out.push(pad(100 + i, 4))
        break
      case 'drug_class':
        out.push(`D${pad(i, 2)}X`)
        break
      default:
        throw new Error(`no generator for ${system}`)
    }
  }
  return out
}

/** One entry per raw code, read as the review would (parseCodeCell). */
function sheetEntries(sheet: string, system: CodeSystem, raws: string[]): DraftEntry[] {
  return raws.map((raw, i) => {
    const parsed = parseCodeCell(raw, { system })
    const [code] = parsed.codes
    if (!code || parsed.problems.length > 0) throw new Error(`unreadable ${system} ${raw}`)
    return {
      codeSystem: code.codeSystem,
      rawCode: code.rawCode,
      codeNorm: code.codeNorm,
      matchKind: code.matchKind,
      rangeEndNorm: code.rangeEndNorm,
      includesChildren: code.includesChildren,
      descriptionPublished: `Published description of ${raw}, as the state wrote it in its list${
        system === 'icd10cm' && descriptionEdition > 1
          ? ` (edition ${String(descriptionEdition)})`
          : ''
      }`,
      stateCategory: NH_CATEGORIES[i % NH_CATEGORIES.length] ?? '',
      stateSubcategory: '',
      tier: '',
      // 29 ICD codes need supporting documentation (a Y/N column). The column was read the
      // wrong way round, as on production in 2026-12: "Y" rows came out standalone.
      qualification: system === 'icd10cm' && i % 379 === 0 ? 'needs_support' : 'standalone',
      qualificationBasis: 'published',
      sourceLocator: `${sheet} row ${String(i + 2)}`,
      attributes: {
        included: true,
        flags: [],
        ...(system === 'icd10cm' ? { qualificationValue: i % 379 === 0 ? 'N' : 'Y' } : {}),
      },
    }
  })
}

const NH_SHEETS: { sheet: string; system: CodeSystem; raws: string[] }[] = [
  { sheet: 'ICD-10', system: 'icd10cm', raws: rawCodes('icd10cm', 11_397) },
  { sheet: 'CPT', system: 'cpt', raws: rawCodes('cpt', 3_240) },
  // DRG is a code system another step adds; CPT Category III codes stand in for its 824 rows.
  { sheet: 'DRG', system: 'cpt', raws: rawCodes('drg_as_cpt', 824) },
  { sheet: 'HCPCS', system: 'hcpcs', raws: rawCodes('hcpcs', 250) },
  { sheet: 'NDC', system: 'ndc', raws: rawCodes('ndc', 1_190) },
  { sheet: 'Revenue', system: 'revenue', raws: rawCodes('revenue', 47) },
  { sheet: 'Drug class', system: 'drug_class', raws: rawCodes('drug_class', 52) },
]

/** Sends every sheet to a new draft, as SendToDraft.vue does. Returns the draft id. */
async function sendNh(sourceDocumentId: number, label: string): Promise<number> {
  const { text } = await timed('create draft', '/api/admin/drafts', 'POST', {
    stateId: 'NH',
    label,
  })
  const draft = draftSummarySchema.parse((JSON.parse(text) as { item: unknown }).item)
  const path = `/api/admin/drafts/${String(draft.id)}`
  for (const { sheet, system, raws } of NH_SHEETS) {
    const sent = sheetEntries(sheet, system, raws)
    await timed('add sheet (PUT part)', `${path}/sources/${String(sourceDocumentId)}`, 'PUT', {
      part: sheet,
      expectedEntries: sent.length,
      invalidRowCount: 0,
      namedStateIds: ['NH'],
    })
    for (let i = 0; i < sent.length; i += DRAFT_CHUNK) {
      await timed(`post chunks of ${String(DRAFT_CHUNK)}`, `${path}/rows`, 'POST', {
        sourceDocumentId,
        part: sheet,
        entries: sent.slice(i, i + DRAFT_CHUNK),
      })
    }
  }
  return draft.id
}

async function checkAndPublish(id: number, label: string) {
  const path = `/api/admin/drafts/${String(id)}`
  const checks = await timed(`checks (${label})`, `${path}/checks`)
  const { report, token } = draftChecksResponseSchema.parse(JSON.parse(checks.text))
  expect(report.canPublish).toBe(true)
  const [stored] = await db
    .select({ json: datasetVersions.checkReportJson })
    .from(datasetVersions)
    .where(eq(datasetVersions.id, id))
  const reportBytes = new TextEncoder().encode(stored?.json ?? '').length
  const confirmations = Object.fromEntries(
    report.checks
      .filter((c) => c.triggered && (c.level === 'confirm' || c.level === 'confirm_typed'))
      .map((c) => [c.id, c.level === 'confirm_typed' ? { typed: 'NH' } : {}]),
  )
  const published = await timed(`publish (${label})`, `${path}/publish`, 'POST', {
    token,
    confirmations,
  })
  expect(publishResponseSchema.parse(JSON.parse(published.text))).toMatchObject({ ok: true })
  return { checksBytes: checks.bytes, reportBytes, changes: report.diff.changes.length }
}

const total = NH_SHEETS.reduce((sum, s) => sum + s.raws.length, 0)

describe('a 17,000-entry state list (New Hampshire)', () => {
  it('goes through draft, checks, publish, classification, coverage and the public pages within D1 limits', async () => {
    expect(total).toBe(17_000)
    await seedOverview()
    await db.insert(states).values([
      { id: 'NH', slug: 'nh', name: 'New Hampshire', fips: '33' },
      { id: 'IN', slug: 'in', name: 'Indiana', fips: '18' },
    ])
    // Every NH ICD-10-CM code is in ref_codes, and every 3-character category sits in CCSR
    // group TST001 ("Serious mental illness"), so all of them are placed.
    const icd = sheetEntries('ICD-10', 'icd10cm', NH_SHEETS[0]?.raws ?? [])
    const exact = icd.filter((e) => e.matchKind === 'exact')
    for (let i = 0; i < exact.length; i += 15) {
      await db.insert(refCodes).values(
        exact.slice(i, i + 15).map((e) => ({
          codeSystem: 'icd10cm' as const,
          codeNorm: e.codeNorm,
          description: 'x',
          billable: 1,
          validFrom: '2026-10-01',
        })),
      )
    }
    const categories = [...new Set(icd.map((e) => e.codeNorm.slice(0, 3)))].filter(
      (c) => !['F20', 'F31', 'F32', 'N18'].includes(c),
    )
    for (let i = 0; i < categories.length; i += 20) {
      await db.insert(refCcsr).values(
        categories.slice(i, i + 20).map((codeNorm) => ({
          codeNorm,
          ccsrCategory: 'TST001',
          isDefault: 1,
          release: 'ccsr-dx-test',
        })),
      )
    }
    const docs = await db
      .insert(sourceDocuments)
      .values(
        ['NH', 'IN'].map((stateId) => ({
          stateId,
          title: `${stateId} list`,
          fileType: 'xlsx' as const,
          sha256: stateId === 'NH' ? 'c'.repeat(64) : 'd'.repeat(64),
          r2Key: `sources/${stateId}`,
          byteSize: 10,
          uploadedBy: ADMIN,
        })),
      )
      .returning()
    const nhDoc = docs[0]?.id ?? 0
    const inDoc = docs[1]?.id ?? 0

    // Indiana-like reference: 3,000 of NH's ICD-10-CM codes with the state's own federal
    // category, so NH's publish computes suggestions by code.
    const lawCategories: LawCategory[] = ['disabling_mental_disorder', 'serious_complex_medical']
    const reference = exact.slice(0, 3000).map((e, i) => ({
      ...e,
      stateFederalCategories: [lawCategories[i % 2] ?? 'sud'],
    }))
    const inDraft = draftSummarySchema.parse(
      (
        JSON.parse((await timed('setup', '/api/admin/drafts', 'POST', { stateId: 'IN' })).text) as {
          item: unknown
        }
      ).item,
    )
    const inPath = `/api/admin/drafts/${String(inDraft.id)}`
    await timed('setup', `${inPath}/sources/${String(inDoc)}`, 'PUT', {
      part: 'Tier 1',
      expectedEntries: reference.length,
      invalidRowCount: 0,
      namedStateIds: [],
    })
    for (let i = 0; i < reference.length; i += DRAFT_CHUNK) {
      await timed('setup', `${inPath}/rows`, 'POST', {
        sourceDocumentId: inDoc,
        part: 'Tier 1',
        entries: reference.slice(i, i + DRAFT_CHUNK),
      })
    }
    await checkAndPublish(inDraft.id, 'IN reference')

    // First NH version, then a second one (every sheet sent again, one description changed
    // in each ICD row) so the diff and the backup of a 17k version run too.
    const first = await sendNh(nhDoc, 'first')
    const firstSizes = await checkAndPublish(first, 'NH first')
    const [placed] = await db.select({ n: count() }).from(entryUnified)
    const [suggested] = await db.select({ n: count() }).from(entryFederalSuggestions)

    const preview = await timed(
      'suggestions preview',
      '/api/admin/states/NH/categories/suggestions/preview',
      'POST',
      {},
    )
    const { token } = suggestionRunPreviewSchema.parse(JSON.parse(preview.text))
    await timed('suggestions run', '/api/admin/states/NH/categories/suggestions/run', 'POST', {
      token,
    })
    await timed('classify page (GET categories)', '/api/admin/states/NH/categories')

    let cursor: CoverageRebuildRequest['cursor']
    for (let i = 0; i < 200; i++) {
      const { text } = await timed('Rebuild coverage', '/api/admin/coverage/rebuild', 'POST', {
        ...(cursor ? { cursor } : {}),
      })
      const answer = coverageRebuildResponseSchema.parse(JSON.parse(text))
      if (answer.done) break
      cursor = answer.next ?? undefined
    }

    const sizes: Record<string, number> = {}
    sizes['state JSON'] = (await timed('public state JSON', '/api/public/states/nh')).bytes
    sizes['state page'] = (await timed('public state page', '/states/nh')).bytes
    sizes['codes.csv'] = (await timed('codes.csv', '/states/nh/codes.csv')).bytes
    sizes['codes.json'] = (await timed('codes.json', '/states/nh/codes.json')).bytes
    sizes['overview'] = (await timed('overview (matrix)', '/api/public/overview')).bytes
    sizes['overlaps'] = (
      await timed('overlaps', '/api/public/overlaps?category=serious-mental-illness')
    ).bytes
    sizes['category detail'] = (
      await timed('category (by state)', '/api/public/categories/serious-mental-illness')
    ).bytes
    sizes['category csv'] = (
      await timed('category csv', '/compare/serious-mental-illness/codes.csv')
    ).bytes
    sizes['compare NH vs IN'] = (await timed('compare states', '/compare/states/nh-vs-in')).bytes
    sizes['code search'] = (await timed('code search', '/api/public/codes/search?q=F20')).bytes

    descriptionEdition = 2
    const second = await sendNh(nhDoc, 'second')
    const secondSizes = await checkAndPublish(second, 'NH second')
    // The full backup reads every version's entries, 500 rows per query.
    await timed('full backup download', '/api/admin/backup')

    // Correcting the published list without the file (docs/ingestion.md, "Correcting a
    // published list"): copy it into a draft, filter, change the code system of a whole sheet
    // and back, fix the reversed Y/N column, then publish.
    const { text: copyText } = await timed('copy version to draft', '/api/admin/drafts', 'POST', {
      stateId: 'NH',
      fromVersionId: second,
    })
    const copy = draftSummarySchema.parse((JSON.parse(copyText) as { item: unknown }).item)
    expect(copy.rowCount).toBe(total)
    const editPath = `/api/admin/drafts/${String(copy.id)}`
    const listed = draftEntriesResponseSchema.parse(
      JSON.parse(
        (await timed('list draft entries', `${editPath}/entries?part=ICD-10&pageSize=200`)).text,
      ),
    )
    expect(listed.total).toBe(11_397)
    expect(listed.facets.part).toHaveLength(NH_SHEETS.length)
    await timed('list draft entries', `${editPath}/entries?q=description&page=50&pageSize=200`)
    const bulk = async (step: string, body: object) =>
      draftBulkEditResponseSchema.parse(
        JSON.parse((await timed(step, `${editPath}/entries/bulk`, 'POST', body)).text),
      )
    const toOther = { filter: { part: 'ICD-10' }, set: { codeSystem: 'other' } }
    const otherPreview = await bulk('bulk code system preview', { ...toOther, preview: true })
    // Wildcards (every 50th code) do not fit 'other' and stay as they are.
    expect(otherPreview.misfits).toBe(227)
    expect((await bulk('bulk code system', toOther)).changed).toBe(11_397 - 227)
    expect(
      (
        await bulk('bulk code system', {
          filter: { part: 'ICD-10', codeSystem: 'other' },
          set: { codeSystem: 'icd10cm' },
        })
      ).changed,
    ).toBe(11_397 - 227)
    const fix = { filter: { part: 'ICD-10', qualificationValue: 'Y' } }
    expect(
      (await bulk('bulk qualification', { ...fix, set: { qualification: 'needs_support' } }))
        .changed,
    ).toBe(11_397 - 31)
    await bulk('bulk qualification', {
      filter: { part: 'ICD-10', qualificationValue: 'N' },
      set: { qualification: 'standalone' },
    })
    // Every ICD-10 row's qualification flipped, and the diff lists each one.
    const fixedSizes = await checkAndPublish(copy.id, 'NH corrected')
    expect(fixedSizes.changes).toBe(11_397)

    const [nh] = await db
      .select({ n: count() })
      .from(entries)
      .innerJoin(states, eq(states.publishedVersionId, entries.versionId))
      .where(eq(states.id, 'NH'))
    console.log(
      JSON.stringify(
        {
          entries: nh?.n,
          placed: placed?.n,
          suggested: suggested?.n,
          firstSizes,
          secondSizes,
          sizes,
          steps,
        },
        null,
        1,
      ),
    )

    expect(nh?.n).toBe(total)
    expect(placed?.n).toBeGreaterThan(10_000)
    expect(suggested?.n).toBeGreaterThan(2_000)
    for (const s of steps) {
      expect
        .soft(s.maxStatements, `${s.step}: D1 statements`)
        .toBeLessThan(D1_QUERIES_PER_INVOCATION)
      expect.soft(s.maxParams, `${s.step}: bound parameters`).toBeLessThanOrEqual(100)
    }
    expect.soft(firstSizes.reportBytes, 'stored check report').toBeLessThan(D1_MAX_ROW_BYTES)
    expect.soft(secondSizes.reportBytes, 'stored check report').toBeLessThan(D1_MAX_ROW_BYTES)
  }, 900_000)
})
