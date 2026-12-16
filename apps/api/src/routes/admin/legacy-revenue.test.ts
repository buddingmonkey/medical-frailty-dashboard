import {
  type DraftEntry,
  draftChecksResponseSchema,
  draftEntryEditResponseSchema,
  draftSummarySchema,
  publishResponseSchema,
} from '@mfcd/shared'
import { env } from 'cloudflare:workers'
import { asc, eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'

import { createDb } from '../../db/client'
import { entries, sourceDocuments, states } from '../../db/schema'
import { ADMIN, accessToken, call } from '../../test/access-fixtures'
import { resetDb } from '../../test/reset-db'

// Louisiana's `054`, `055`, `064`, `065`, `066` are MS-DRGs mislabelled as revenue codes, stored
// before migration 0021 as the padded code 0054. 0021 leaves them alone (docs/data-model.md), so
// every path that stores or re-checks entries must keep accepting that form: the rows API (used
// by upload and restore), copying a version to a draft, publishing, and the admin's edit that
// switches the row to MS-DRG.

const db = createDb(env.DB)
let laDoc = 0

async function send(method: string, path: string, body?: unknown) {
  return call(path, { token: await accessToken(), method, ...(body === undefined ? {} : { body }) })
}

const entry = (patch: Partial<DraftEntry>): DraftEntry => ({
  codeSystem: 'icd10cm',
  rawCode: 'F20.0',
  codeNorm: 'F200',
  matchKind: 'exact',
  rangeEndNorm: null,
  includesChildren: 0,
  descriptionPublished: 'Paranoid schizophrenia',
  stateCategory: 'Cancer',
  stateSubcategory: 'Service',
  tier: '',
  qualification: 'standalone',
  qualificationBasis: 'published',
  sourceLocator: 'page 1',
  attributes: { included: true, flags: [] },
  ...patch,
})

/** The old stored form: raw `054`, revenue code 0054. */
const LEGACY = entry({
  codeSystem: 'revenue',
  rawCode: '054',
  codeNorm: '0054',
  descriptionPublished: 'Nervous System Neoplasms with MCC',
  sourceLocator: 'page 42',
})

async function newDraft(body: object = {}) {
  const res = await send('POST', '/api/admin/drafts', { stateId: 'LA', ...body })
  expect(res.status).toBe(201)
  return draftSummarySchema.parse((await res.json<{ item: unknown }>()).item)
}

async function publish(id: number) {
  const checks = await send('GET', `/api/admin/drafts/${String(id)}/checks`)
  const { report, token } = draftChecksResponseSchema.parse(await checks.json())
  expect(report.canPublish).toBe(true)
  const confirmations = Object.fromEntries(
    report.checks
      .filter((c) => c.triggered && (c.level === 'confirm' || c.level === 'confirm_typed'))
      .map((c) => [c.id, c.level === 'confirm_typed' ? { typed: 'LA' } : {}]),
  )
  const res = await send('POST', `/api/admin/drafts/${String(id)}/publish`, {
    token,
    confirmations,
  })
  expect(res.status).toBe(200)
  publishResponseSchema.parse(await res.json())
}

const stored = (versionId: number) =>
  db.select().from(entries).where(eq(entries.versionId, versionId)).orderBy(asc(entries.id))

/** LA's list with the legacy row, sent through the rows API and published. */
async function publishedLa(): Promise<number> {
  const draft = await newDraft()
  const path = `/api/admin/drafts/${String(draft.id)}`
  const put = await send('PUT', `${path}/sources/${String(laDoc)}`, {
    part: 'Pages 1–73',
    expectedEntries: 2,
    invalidRowCount: 0,
    namedStateIds: ['LA'],
  })
  expect(put.status).toBe(200)
  const rows = await send('POST', `${path}/rows`, {
    sourceDocumentId: laDoc,
    part: 'Pages 1–73',
    entries: [entry({}), LEGACY],
  })
  expect(rows.status).toBe(200)
  await publish(draft.id)
  return draft.id
}

describe('Louisiana revenue rows stored before migration 0021', () => {
  beforeEach(async () => {
    await resetDb(env.DB)
    await db.insert(states).values({ id: 'LA', slug: 'la', name: 'Louisiana', fips: '22' })
    const [doc] = await db
      .insert(sourceDocuments)
      .values({
        stateId: 'LA',
        title: 'LA list',
        fileType: 'pdf',
        sha256: 'd'.repeat(64),
        r2Key: 'sources/la',
        byteSize: 10,
        uploadedBy: ADMIN,
      })
      .returning()
    laDoc = doc?.id ?? 0
  })

  it('are accepted by the rows API (upload and restore) and published as sent', async () => {
    const published = await publishedLa()
    expect((await stored(published)).find((e) => e.rawCode === '054')).toMatchObject({
      codeSystem: 'revenue',
      codeNorm: '0054',
      matchKind: 'exact',
    })
  })

  it('are copied to a draft unchanged, and the copy publishes', async () => {
    const published = await publishedLa()
    const copy = await newDraft({ fromVersionId: published })
    const strip = (rows: Awaited<ReturnType<typeof stored>>) =>
      rows.map((r) =>
        Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'id' && k !== 'versionId')),
      )
    expect(strip(await stored(copy.id))).toEqual(strip(await stored(published)))
    await publish(copy.id)
  })

  it('switch to MS-DRG `054` with the admin’s row edit, and the draft publishes', async () => {
    const copy = await newDraft({ fromVersionId: await publishedLa() })
    const target = (await stored(copy.id)).find((e) => e.rawCode === '054')
    const res = await send(
      'PATCH',
      `/api/admin/drafts/${String(copy.id)}/entries/${String(target?.id)}`,
      { codeSystem: 'drg' },
    )
    expect(res.status).toBe(200)
    const { item } = draftEntryEditResponseSchema.parse(await res.json())
    expect(item).toMatchObject({
      codeSystem: 'drg',
      rawCode: '054',
      codeNorm: '054',
      matchKind: 'exact',
    })
    await publish(copy.id)
  })

  it('still read as the family 054X when a file is read again', async () => {
    const draft = await newDraft()
    const path = `/api/admin/drafts/${String(draft.id)}`
    await send('PUT', `${path}/sources/${String(laDoc)}`, {
      part: 'Sheet 1',
      expectedEntries: 1,
      invalidRowCount: 0,
      namedStateIds: ['LA'],
    })
    const family = entry({
      codeSystem: 'revenue',
      rawCode: '054',
      codeNorm: '054',
      matchKind: 'prefix',
      includesChildren: 1,
    })
    const rows = await send('POST', `${path}/rows`, {
      sourceDocumentId: laDoc,
      part: 'Sheet 1',
      entries: [family],
    })
    expect(rows.status).toBe(200)
    expect((await stored(draft.id))[0]).toMatchObject({ codeNorm: '054', matchKind: 'prefix' })
  })
})
