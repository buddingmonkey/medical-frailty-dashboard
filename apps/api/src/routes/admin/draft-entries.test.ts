import {
  auditListResponseSchema,
  type CodeSystem,
  type DraftEntry,
  draftBulkEditResponseSchema,
  draftChecksResponseSchema,
  draftDetailSchema,
  draftEntriesResponseSchema,
  draftEntryEditResponseSchema,
  draftSummarySchema,
  publishResponseSchema,
} from '@mfcd/shared'
import { env } from 'cloudflare:workers'
import { and, asc, eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'

import { createDb } from '../../db/client'
import { datasetVersions, entries, sourceDocuments, states } from '../../db/schema'
import { ADMIN, accessToken, call } from '../../test/access-fixtures'
import { resetDb } from '../../test/reset-db'

// Correcting a published list without the source file (docs/ingestion.md, "Correcting a
// published list"): copy a version into a draft, list and filter its entries, change them in
// bulk or one at a time, then publish through the usual checks.

const db = createDb(env.DB)

async function send(method: string, path: string, body?: unknown) {
  return call(path, { token: await accessToken(), method, ...(body === undefined ? {} : { body }) })
}

/** One entry of a sheet whose Y/N column reads `value`; `qualification` as the mapping read it. */
function row(
  part: string,
  n: number,
  raw: string,
  value: string,
  patch: Partial<DraftEntry> = {},
): DraftEntry {
  const system: CodeSystem = patch.codeSystem ?? 'icd10cm'
  const norm = system === 'revenue' ? raw.padStart(4, '0') : raw.replace('.', '')
  return {
    codeSystem: system,
    rawCode: raw,
    codeNorm: norm,
    matchKind: 'exact',
    rangeEndNorm: null,
    includesChildren: 0,
    descriptionPublished: `Description of ${raw}`,
    stateCategory: 'Chronic conditions',
    stateSubcategory: '',
    tier: '',
    // The mapping was reversed: Y (needs documentation) was read as standalone.
    qualification: value === 'Y' ? 'standalone' : 'needs_support',
    qualificationBasis: 'published',
    sourceLocator: `${part} row ${String(n)}`,
    attributes: { included: true, flags: [], qualificationValue: value },
    ...patch,
  }
}

const SHEETS: Record<string, DraftEntry[]> = {
  'DX Codes': [
    row('DX Codes', 2, 'F20.0', 'Y'),
    row('DX Codes', 3, 'F31.0', 'N'),
    row('DX Codes', 4, 'F32.9', 'Y', { stateCategory: 'Behavioral health' }),
    row('DX Codes', 5, 'E10.9', 'N'),
  ],
  'DRG Codes': [
    row('DRG Codes', 2, '100', 'Y', { codeSystem: 'revenue', qualification: 'standalone' }),
    row('DRG Codes', 3, '101', 'Y', { codeSystem: 'revenue', qualification: 'standalone' }),
    row('DRG Codes', 4, '1000', 'Y', { codeSystem: 'revenue', qualification: 'standalone' }),
  ],
}
const TOTAL = Object.values(SHEETS).flat().length

let nhDoc = 0

async function newDraft(body: object) {
  const res = await send('POST', '/api/admin/drafts', { stateId: 'NH', ...body })
  return { res, body: await res.json<{ item?: unknown; error?: string }>() }
}

async function checksOf(id: number) {
  const res = await send('GET', `/api/admin/drafts/${String(id)}/checks`)
  expect(res.status).toBe(200)
  return draftChecksResponseSchema.parse(await res.json())
}

async function publish(id: number) {
  const { report, token } = await checksOf(id)
  expect(report.canPublish).toBe(true)
  const confirmations = Object.fromEntries(
    report.checks
      .filter((c) => c.triggered && (c.level === 'confirm' || c.level === 'confirm_typed'))
      .map((c) => [c.id, c.level === 'confirm_typed' ? { typed: 'NH' } : {}]),
  )
  const res = await send('POST', `/api/admin/drafts/${String(id)}/publish`, {
    token,
    confirmations,
  })
  expect(res.status).toBe(200)
  publishResponseSchema.parse(await res.json())
  return report
}

/** NH's list sent sheet by sheet and published, as the upload screens do. Returns its id. */
async function publishedNh(): Promise<number> {
  const { body } = await newDraft({})
  const draft = draftSummarySchema.parse(body.item)
  const path = `/api/admin/drafts/${String(draft.id)}`
  for (const [part, sent] of Object.entries(SHEETS)) {
    const put = await send('PUT', `${path}/sources/${String(nhDoc)}`, {
      part,
      expectedEntries: sent.length,
      invalidRowCount: 0,
      namedStateIds: ['NH'],
    })
    expect(put.status).toBe(200)
    const rows = await send('POST', `${path}/rows`, {
      sourceDocumentId: nhDoc,
      part,
      entries: sent,
    })
    expect(rows.status).toBe(200)
  }
  await publish(draft.id)
  return draft.id
}

async function copyOf(versionId: number) {
  const { res, body } = await newDraft({ fromVersionId: versionId, label: 'DX fix' })
  expect(res.status).toBe(201)
  return draftSummarySchema.parse(body.item)
}

async function list(id: number, query: Record<string, string> = {}) {
  const res = await send(
    'GET',
    `/api/admin/drafts/${String(id)}/entries?${new URLSearchParams(query).toString()}`,
  )
  expect(res.status).toBe(200)
  return draftEntriesResponseSchema.parse(await res.json())
}

async function bulk(id: number, body: object) {
  return send('POST', `/api/admin/drafts/${String(id)}/entries/bulk`, body)
}

async function bulkOk(id: number, body: object) {
  const res = await bulk(id, body)
  expect(res.status).toBe(200)
  return draftBulkEditResponseSchema.parse(await res.json())
}

async function audits(action: string) {
  const res = await send('GET', '/api/admin/audit')
  return auditListResponseSchema.parse(await res.json()).items.filter((a) => a.action === action)
}

/** Rows without some fields, to compare what is left. */
const without = <T extends object>(rows: T[], keys: readonly (keyof T)[]) =>
  rows.map((r) =>
    Object.fromEntries(Object.entries(r).filter(([k]) => !keys.includes(k as keyof T))),
  )

const stored = (versionId: number) =>
  db.select().from(entries).where(eq(entries.versionId, versionId)).orderBy(asc(entries.id))

const DX_FIX = {
  filter: { part: 'DX Codes', qualificationValue: 'Y' },
  set: { qualification: 'needs_support' },
}
const DX_FIX_N = {
  filter: { part: 'DX Codes', qualificationValue: 'N' },
  set: { qualification: 'standalone' },
}

describe('correcting a published list in a draft', () => {
  beforeEach(async () => {
    await resetDb(env.DB)
    await db.insert(states).values([
      { id: 'NH', slug: 'nh', name: 'New Hampshire', fips: '33' },
      { id: 'MT', slug: 'mt', name: 'Montana', fips: '30' },
    ])
    const [doc] = await db
      .insert(sourceDocuments)
      .values({
        stateId: 'NH',
        title: 'NH list',
        fileType: 'xlsx',
        sha256: 'c'.repeat(64),
        r2Key: 'sources/nh',
        byteSize: 10,
        uploadedBy: ADMIN,
      })
      .returning()
    nhDoc = doc?.id ?? 0
  })

  describe('copying a version into a draft', () => {
    it('copies every entry, source and part, so the checks find nothing half sent', async () => {
      const published = await publishedNh()
      const copy = await copyOf(published)
      expect(copy).toMatchObject({ status: 'draft', label: 'DX fix', rowCount: TOTAL })
      expect(copy.versionNo).toBe(2)

      const before = await stored(published)
      const after = await stored(copy.id)
      expect(without(after, ['id', 'versionId'])).toEqual(without(before, ['id', 'versionId']))

      const detail = draftDetailSchema.parse(
        await (await send('GET', `/api/admin/drafts/${String(copy.id)}`)).json(),
      )
      expect(
        detail.parts.map((p) => [p.part, p.expectedEntries, p.storedEntries, p.invalidRowCount]),
      ).toEqual([
        ['DRG Codes', 3, 3, 0],
        ['DX Codes', 4, 4, 0],
      ])
      expect(detail.parts[0]?.namedStateIds).toEqual(['NH'])

      const { report } = await checksOf(copy.id)
      expect(report.diff.totals).toEqual({
        added: 0,
        removed: 0,
        descriptionChanged: 0,
        categoryChanged: 0,
        qualificationChanged: 0,
      })
      expect(report.checks.find((c) => c.id === 'incomplete_upload')?.triggered).toBe(false)
      // Same files and no change at all: the checks ask "nothing changed?".
      expect(report.checks.find((c) => c.id === 'same_source')?.triggered).toBe(true)

      const [audit] = await audits('draft.copy')
      expect(audit?.target).toBe(`version:${String(copy.id)}`)
      expect(audit?.details).toMatchObject({
        stateId: 'NH',
        fromVersionId: published,
        fromVersionNo: 1,
        entries: TOTAL,
      })
      // The published version is untouched.
      expect(await stored(published)).toEqual(before)
    })

    it('copies a superseded version too, and allows a second open draft', async () => {
      const first = await publishedNh()
      await publishedNh()
      const copy = await copyOf(first)
      expect(copy.rowCount).toBe(TOTAL)
      expect((await copyOf(first)).versionNo).toBe(copy.versionNo + 1)
    })

    it('copies only a published or superseded version of the same state', async () => {
      const published = await publishedNh()
      const draft = await copyOf(published)
      expect((await newDraft({ fromVersionId: draft.id })).res.status).toBe(400)
      const mt = await send('POST', '/api/admin/drafts', {
        stateId: 'MT',
        fromVersionId: published,
      })
      expect(mt.status).toBe(400)
      expect((await newDraft({ fromVersionId: 99_999 })).res.status).toBe(400)
      const versions = await db
        .select({ id: datasetVersions.id })
        .from(datasetVersions)
        .where(eq(datasetVersions.stateId, 'MT'))
      expect(versions).toEqual([])
    })
  })

  describe('listing a draft’s entries', () => {
    it('filters, pages and counts each filter’s values', async () => {
      const copy = await copyOf(await publishedNh())
      const all = await list(copy.id)
      expect(all.total).toBe(TOTAL)
      expect(all.facets.part).toEqual([
        { value: 'DRG Codes', count: 3 },
        { value: 'DX Codes', count: 4 },
      ])
      expect(all.facets.qualificationValue).toEqual([
        { value: 'N', count: 2 },
        { value: 'Y', count: 5 },
      ])
      expect(all.facets.category).toEqual([
        { category: 'Behavioral health', subcategory: '', count: 1 },
        { category: 'Chronic conditions', subcategory: '', count: 6 },
      ])

      const dx = await list(copy.id, { part: 'DX Codes', qualificationValue: 'Y' })
      expect(dx.items.map((e) => e.rawCode)).toEqual(['F20.0', 'F32.9'])
      expect(dx.items[0]).toMatchObject({
        sourcePart: 'DX Codes',
        sourceLocator: 'DX Codes row 2',
        qualificationValue: 'Y',
        qualification: 'standalone',
      })
      expect(dx.total).toBe(2)
      // A facet leaves out its own filter: both parts still show, counted within Y.
      expect(dx.facets.part).toEqual([
        { value: 'DRG Codes', count: 3 },
        { value: 'DX Codes', count: 2 },
      ])
      expect(dx.facets.qualificationValue).toEqual([
        { value: 'N', count: 2 },
        { value: 'Y', count: 2 },
      ])

      const page2 = await list(copy.id, { pageSize: '3', page: '2' })
      expect(page2.items.map((e) => e.rawCode)).toEqual(['E10.9', '100', '101'])
      expect((await list(copy.id, { q: 'f3' })).items.map((e) => e.rawCode)).toEqual([
        'F31.0',
        'F32.9',
      ])
      expect((await list(copy.id, { q: 'description of e10' })).total).toBe(1)
      expect((await list(copy.id, { q: '%' })).total).toBe(0)
      expect(
        (await list(copy.id, { stateCategory: 'Behavioral health', stateSubcategory: '' })).total,
      ).toBe(1)
      expect((await list(copy.id, { codeSystem: 'revenue' })).total).toBe(3)
      expect((await list(copy.id, { qualification: 'needs_support' })).total).toBe(2)
    })

    it('refuses a bad query and an unknown draft', async () => {
      const copy = await copyOf(await publishedNh())
      const bad = await send('GET', `/api/admin/drafts/${String(copy.id)}/entries?pageSize=5000`)
      expect(bad.status).toBe(400)
      expect((await send('GET', '/api/admin/drafts/99999/entries')).status).toBe(404)
    })
  })

  describe('bulk changes by filter', () => {
    it('previews without writing, then changes only the matching rows that differ', async () => {
      const copy = await copyOf(await publishedNh())
      const preview = await bulkOk(copy.id, { ...DX_FIX, preview: true })
      expect(preview).toEqual({
        preview: true,
        matched: 2,
        changed: 2,
        misfits: 0,
        misfitSamples: [],
      })
      expect((await list(copy.id, { qualification: 'needs_support' })).total).toBe(2)

      expect(await bulkOk(copy.id, DX_FIX)).toMatchObject({ preview: false, changed: 2 })
      const after = await list(copy.id, { part: 'DX Codes' })
      expect(after.items.map((e) => [e.rawCode, e.qualification])).toEqual([
        ['F20.0', 'needs_support'],
        ['F31.0', 'needs_support'],
        ['F32.9', 'needs_support'],
        ['E10.9', 'needs_support'],
      ])
      // Already changed: nothing left to change.
      expect(await bulkOk(copy.id, { ...DX_FIX, preview: true })).toMatchObject({
        matched: 2,
        changed: 0,
      })
      const [audit] = await audits('draft.edit')
      expect(audit?.details).toEqual({
        filter: DX_FIX.filter,
        set: DX_FIX.set,
        changed: 2,
      })
      // The stored report no longer describes the rows.
      const [version] = await db
        .select({ report: datasetVersions.checkReportJson })
        .from(datasetVersions)
        .where(eq(datasetVersions.id, copy.id))
      expect(version?.report).toBeNull()
    })

    it('changes the code system, reading each code again, and leaves misfits unchanged', async () => {
      const copy = await copyOf(await publishedNh())
      const change = {
        filter: { part: 'DRG Codes' },
        set: { codeSystem: 'drg', qualification: 'needs_support' },
      }
      const preview = await bulkOk(copy.id, { ...change, preview: true })
      expect(preview).toMatchObject({ matched: 3, changed: 2, misfits: 1 })
      expect(preview.misfitSamples.map(({ rawCode, message }) => [rawCode, message])).toEqual([
        ['1000', '“1000” is not a code in this code system.'],
      ])
      expect(await bulkOk(copy.id, change)).toMatchObject({ changed: 2, misfits: 1 })
      const rows = (await list(copy.id, { part: 'DRG Codes' })).items
      expect(rows.map((e) => [e.rawCode, e.codeSystem, e.codeNorm, e.qualification])).toEqual([
        ['100', 'drg', '100', 'needs_support'],
        ['101', 'drg', '101', 'needs_support'],
        ['1000', 'revenue', '1000', 'standalone'],
      ])
    })

    it('changes the tier of the matching rows, with or without a new code system (UT)', async () => {
      const copy = await copyOf(await publishedNh())
      const change = { filter: { part: 'DX Codes' }, set: { tier: 'Tier 2' } }
      expect(await bulkOk(copy.id, { ...change, preview: true })).toMatchObject({
        matched: 4,
        changed: 4,
      })
      expect((await list(copy.id, { part: 'DX Codes' })).items.map((e) => e.tier)).toEqual([
        null,
        null,
        null,
        null,
      ])
      const { token } = await checksOf(copy.id)
      expect(await bulkOk(copy.id, change)).toMatchObject({ changed: 4 })
      // A tier change means running the checks again before publishing.
      expect((await checksOf(copy.id)).token).not.toBe(token)
      expect(await bulkOk(copy.id, { ...change, preview: true })).toMatchObject({ changed: 0 })
      const [audit] = await audits('draft.edit')
      expect(audit?.details).toEqual({ filter: change.filter, set: change.set, changed: 4 })

      const recode = { filter: { part: 'DRG Codes' }, set: { codeSystem: 'drg', tier: 'Tier 1' } }
      expect(await bulkOk(copy.id, recode)).toMatchObject({ changed: 2, misfits: 1 })
      const rows = await list(copy.id)
      expect(rows.items.map((e) => [e.rawCode, e.tier])).toEqual([
        ['F20.0', 'Tier 2'],
        ['F31.0', 'Tier 2'],
        ['F32.9', 'Tier 2'],
        ['E10.9', 'Tier 2'],
        ['100', 'Tier 1'],
        ['101', 'Tier 1'],
        ['1000', null],
      ])
    })

    it('drops the matching rows and keeps the part counts whole', async () => {
      const copy = await copyOf(await publishedNh())
      const drop = { filter: { part: 'DX Codes', qualificationValue: 'N' }, drop: true }
      expect(await bulkOk(copy.id, { ...drop, preview: true })).toMatchObject({
        matched: 2,
        changed: 2,
      })
      expect(await stored(copy.id)).toHaveLength(TOTAL)
      expect(await bulkOk(copy.id, drop)).toMatchObject({ changed: 2 })
      const detail = draftDetailSchema.parse(
        await (await send('GET', `/api/admin/drafts/${String(copy.id)}`)).json(),
      )
      expect(detail.rowCount).toBe(TOTAL - 2)
      expect(detail.parts.map((p) => [p.part, p.expectedEntries, p.storedEntries])).toEqual([
        ['DRG Codes', 3, 3],
        ['DX Codes', 2, 2],
      ])
      const { report } = await checksOf(copy.id)
      expect(report.checks.find((c) => c.id === 'incomplete_upload')?.triggered).toBe(false)
      expect(report.diff.totals.removed).toBe(2)
    })

    it('changes nothing on a version that is not a draft, and refuses a bad body', async () => {
      const published = await publishedNh()
      expect((await bulk(published, DX_FIX)).status).toBe(409)
      expect((await bulk(published, { filter: {}, drop: true })).status).toBe(409)
      expect((await stored(published)).map((e) => e.qualification)).toEqual(
        Object.values(SHEETS)
          .flat()
          .map((e) => e.qualification),
      )
      const copy = await copyOf(published)
      expect((await bulk(copy.id, { filter: {}, set: {} })).status).toBe(400)
      expect((await bulk(copy.id, { filter: {} })).status).toBe(400)
      expect((await bulk(99_999, DX_FIX)).status).toBe(404)
    })
  })

  describe('one row', () => {
    it('edits a row’s code, description and fields, reading the code again', async () => {
      const copy = await copyOf(await publishedNh())
      const [target] = (await list(copy.id, { q: 'F20.0' })).items
      const path = `/api/admin/drafts/${String(copy.id)}/entries/${String(target?.id)}`
      const res = await send('PATCH', path, {
        rawCode: 'F20.1',
        descriptionPublished: 'Hebephrenic schizophrenia',
        qualification: 'needs_support',
      })
      expect(res.status).toBe(200)
      const { item } = draftEntryEditResponseSchema.parse(await res.json())
      expect(item).toMatchObject({
        rawCode: 'F20.1',
        codeNorm: 'F201',
        descriptionPublished: 'Hebephrenic schizophrenia',
        qualification: 'needs_support',
        sourceLocator: 'DX Codes row 2',
      })

      const bad = await send('PATCH', path, { rawCode: 'not a code' })
      expect(bad.status).toBe(400)
      expect((await bad.json<{ error: string }>()).error).toContain('not a code')
      const drg = await send('PATCH', path, { codeSystem: 'cpt' })
      expect(drg.status).toBe(400)

      const [audit] = await audits('draft.edit_row')
      expect(audit?.details).toMatchObject({
        entryId: target?.id,
        set: { rawCode: 'F20.1', qualification: 'needs_support' },
      })
    })

    it('drops a row and lowers its part’s expected count', async () => {
      const copy = await copyOf(await publishedNh())
      const [target] = (await list(copy.id, { q: '101' })).items
      const res = await send(
        'POST',
        `/api/admin/drafts/${String(copy.id)}/entries/${String(target?.id)}/drop`,
        {},
      )
      expect(res.status).toBe(200)
      const detail = draftDetailSchema.parse(
        await (await send('GET', `/api/admin/drafts/${String(copy.id)}`)).json(),
      )
      expect(detail.parts.find((p) => p.part === 'DRG Codes')).toMatchObject({
        expectedEntries: 2,
        storedEntries: 2,
      })
      const [audit] = await audits('draft.edit_row')
      expect(audit?.details).toMatchObject({
        entryId: target?.id,
        drop: true,
      })
    })

    it('touches only an entry of that draft, and only while it is a draft', async () => {
      const published = await publishedNh()
      const copy = await copyOf(published)
      const [publishedEntry] = await stored(published)
      const other = `/api/admin/drafts/${String(copy.id)}/entries/${String(publishedEntry?.id)}`
      expect((await send('PATCH', other, { qualification: 'unknown' })).status).toBe(404)
      expect((await send('POST', `${other}/drop`, {})).status).toBe(404)
      const own = `/api/admin/drafts/${String(published)}/entries/${String(publishedEntry?.id)}`
      expect((await send('PATCH', own, { qualification: 'unknown' })).status).toBe(409)
      expect((await send('POST', `${own}/drop`, {})).status).toBe(409)
      expect(await stored(published)).toHaveLength(TOTAL)
    })
  })

  it('fixes a reversed Y/N column end to end: copy, bulk fix one part, checks, publish', async () => {
    const v1 = await publishedNh()
    const copy = await copyOf(v1)
    await bulkOk(copy.id, DX_FIX)
    await bulkOk(copy.id, DX_FIX_N)

    // The diff shows each qualification fix, and the same files with changed rows are not
    // "nothing changed?".
    const report = await publish(copy.id)
    expect(report.diff.totals).toEqual({
      added: 0,
      removed: 0,
      descriptionChanged: 0,
      categoryChanged: 0,
      qualificationChanged: 4,
    })
    expect(report.diff.bySystem.icd10cm?.qualificationChanged).toBe(4)
    expect(report.diff.changes.find((c) => c.code === 'F20.0')).toEqual({
      kind: 'qualification_changed',
      codeSystem: 'icd10cm',
      code: 'F20.0',
      before: 'Enough by itself',
      after: 'Needs another code or documentation',
    })
    expect(report.checks.find((c) => c.id === 'same_source')?.triggered).toBe(false)

    const [nh] = await db
      .select({ publishedVersionId: states.publishedVersionId })
      .from(states)
      .where(eq(states.id, 'NH'))
    expect(nh?.publishedVersionId).toBe(copy.id)
    const [old] = await db
      .select({ status: datasetVersions.status })
      .from(datasetVersions)
      .where(eq(datasetVersions.id, v1))
    expect(old?.status).toBe('superseded')

    const before = await stored(v1)
    const after = await stored(copy.id)
    expect(after).toHaveLength(before.length)
    const changed = after.filter((e, i) => e.qualification !== before[i]?.qualification)
    expect(changed.map((e) => [e.rawCode, e.qualification])).toEqual([
      ['F20.0', 'needs_support'],
      ['F31.0', 'standalone'],
      ['F32.9', 'needs_support'],
      ['E10.9', 'standalone'],
    ])
    // Nothing else moved: the other part keeps its qualification.
    const drg = await db
      .select({ q: entries.qualification })
      .from(entries)
      .where(and(eq(entries.versionId, copy.id), eq(entries.sourcePart, 'DRG Codes')))
    expect(drg.map((e) => e.q)).toEqual(['standalone', 'standalone', 'standalone'])
    const others = ['qualification', 'id', 'versionId'] as const
    expect(without(after, others)).toEqual(without(before, others))
  })

  it('refuses to publish rows edited after the checks ran', async () => {
    const copy = await copyOf(await publishedNh())
    const { token } = await checksOf(copy.id)
    await bulkOk(copy.id, DX_FIX)
    const res = await send('POST', `/api/admin/drafts/${String(copy.id)}/publish`, {
      token,
      confirmations: {},
    })
    expect(res.status).toBe(409)
  })
})
