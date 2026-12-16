// Migration 0021 (revenue code families): a revenue code written with three digits and its
// leading zero (`065`) was stored padded, as the code 0065; it means the family 065X (0650–0659).
// 0021 rewrites those rows in place, in every version, so the entries keep their ids and the
// rows that reference them. This test starts from an empty D1, applies 0000-0020, stores rows in
// the old form and in forms that must not change, applies 0021 and checks each row. Its own
// database, so it never meets the other migration tests.
import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { parseCodeCell } from '@mfcd/shared'
import { beforeAll, describe, expect, it } from 'vitest'

const { TEST_MIGRATIONS, MIGRATION_DB_0021: db } = env as Env & {
  TEST_MIGRATIONS: D1Migration[]
  MIGRATION_DB_0021: D1Database
}
const before0021 = TEST_MIGRATIONS.filter((m) => m.name < '0021_')
const through0021 = TEST_MIGRATIONS.filter((m) => m.name < '0022_')

interface EntryRow {
  id: number
  version_id: number
  code_system: string
  raw_code: string
  code_norm: string
  match_kind: string
  range_end_norm: string | null
  includes_children: number | null
}

async function run(sql: string, ...binds: unknown[]) {
  await db
    .prepare(sql)
    .bind(...binds)
    .run()
}

async function entries(): Promise<Map<number, EntryRow>> {
  const { results } = await db
    .prepare(
      `SELECT id, version_id, code_system, raw_code, code_norm, match_kind, range_end_norm,
              includes_children FROM entries ORDER BY id`,
    )
    .all<EntryRow>()
  return new Map(results.map((r) => [r.id, r]))
}

async function rowsOf(table: string): Promise<string[]> {
  const { results } = await db.prepare(`SELECT * FROM "${table}"`).all()
  return results.map((r) => JSON.stringify(r)).sort()
}

/** [id, version, system, raw, norm, kind, range end] as the reader before 0021 stored them. */
const stored: [number, number, string, string, string, string, string | null][] = [
  // The old form: converted.
  [1, 21, 'revenue', '065', '0065', 'exact', null], // published
  [2, 22, 'revenue', '054', '0054', 'exact', null], // superseded
  [3, 23, 'revenue', '066', '0066', 'exact', null], // draft
  [4, 21, 'revenue', '065-069', '0065', 'range', '0069'],
  [5, 21, 'revenue', '065 – 069', '0065', 'range', '0069'],
  [6, 23, 'revenue', '065-0699', '0065', 'range', '0699'],
  // Not a family: unchanged.
  [10, 21, 'revenue', '0065', '0065', 'exact', null], // written with four digits
  [11, 21, 'revenue', '65', '0065', 'exact', null], // two digits: a number that lost its zeros
  [12, 21, 'revenue', '001', '0001', 'exact', null], // 000–009 are not families
  [13, 21, 'revenue', '912', '0912', 'exact', null],
  [14, 21, 'revenue', '0650-0659', '0650', 'range', '0659'],
  [15, 21, 'revenue', '65-69', '0065', 'range', '0069'],
  [16, 21, 'drg', '065', '065', 'exact', null],
  [17, 21, 'icd10cm', 'F20.0', 'F200', 'exact', null],
  // Louisiana: its 3-digit "revenue" codes are MS-DRGs mislabelled, left for the admin.
  [20, 31, 'revenue', '054', '0054', 'exact', null],
  [21, 31, 'revenue', '065-069', '0065', 'range', '0069'],
]

async function seed() {
  await run(
    `INSERT INTO source_documents (id, state_id, title, file_type, sha256, r2_key, byte_size, uploaded_by)
     VALUES (11, 'MN', 'MN list', 'xlsx', 'sha-mn', 'sources/MN/a.xlsx', 100, 'admin')`,
  )
  await run(
    `INSERT INTO dataset_versions (id, state_id, version_no, status, created_by, row_count)
     VALUES (22, 'MN', 1, 'superseded', 'admin', 1), (21, 'MN', 2, 'published', 'admin', 11),
            (31, 'LA', 1, 'published', 'admin', 2),
            (23, 'MN', 3, 'draft', 'admin', 2)`,
  )
  await run(`UPDATE states SET status = 'published', published_version_id = 21 WHERE id = 'MN'`)
  for (const [id, version, system, raw, norm, kind, end] of stored) {
    await run(
      `INSERT INTO entries (id, version_id, code_system, raw_code, code_norm, match_kind,
         range_end_norm, includes_children, description_published, state_category,
         attributes_json, source_document_id, source_part)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, ?8, 'Services', '{"included":true,"flags":[]}', 11,
         'Tier 1')`,
      id,
      version,
      system,
      raw,
      norm,
      kind,
      end,
      `Row ${String(id)} hospice`,
    )
  }
  const unified = await db
    .prepare(`SELECT id FROM unified_categories ORDER BY id LIMIT 1`)
    .first<{ id: number }>()
  await run(
    `INSERT INTO entry_unified (entry_id, unified_id, basis, reviewed)
     VALUES (1, ?1, 'mapping', 1), (4, ?1, 'by_code', 0), (10, ?1, 'mapping', 0)`,
    unified?.id,
  )
  await run(
    `INSERT INTO entry_federal_suggestions (entry_id, federal_category, level, reference_state_id,
       reviewed, reviewed_by, reviewed_at)
     VALUES (1, 'serious_complex_medical', 'exact', 'CT', 1, 'admin', '2026-12-16T00:00:00.000Z'),
            (3, 'sud', 'exact', 'CT', 0, NULL, NULL)`,
  )
}

let before: Map<number, EntryRow>
let unifiedBefore: string[]
let suggestionsBefore: string[]

beforeAll(async () => {
  await applyD1Migrations(db, before0021)
  await seed()
  before = await entries()
  unifiedBefore = await rowsOf('entry_unified')
  suggestionsBefore = await rowsOf('entry_federal_suggestions')
  await applyD1Migrations(db, through0021)
})

describe('migration 0021: revenue code families', () => {
  it('ran on top of 0020', async () => {
    const last = await db
      .prepare(`SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 1`)
      .first<{ name: string }>()
    expect(last?.name).toMatch(/^0021_/)
  })

  it('turns padded 3-digit codes into the family, in every version', async () => {
    const after = await entries()
    for (const id of [1, 2, 3]) {
      const raw = before.get(id)?.raw_code ?? ''
      expect(after.get(id)).toEqual({
        ...before.get(id),
        code_norm: raw,
        match_kind: 'prefix',
        range_end_norm: null,
        includes_children: 1,
      })
    }
  })

  it('turns ranges of padded families into ranges of families', async () => {
    const after = await entries()
    for (const id of [4, 5]) {
      expect(after.get(id)).toMatchObject({
        code_norm: '065',
        match_kind: 'range',
        range_end_norm: '069',
        includes_children: 1,
      })
    }
    expect(after.get(6)).toMatchObject({
      code_norm: '065',
      match_kind: 'range',
      range_end_norm: '0699',
      includes_children: 1,
    })
  })

  it('leaves every other row as it was, and Louisiana’s rows', async () => {
    const after = await entries()
    for (const id of [10, 11, 12, 13, 14, 15, 16, 17, 20, 21])
      expect(after.get(id)).toEqual(before.get(id))
  })

  it('leaves every row as the reader reads its raw code now (draft edits and restore)', async () => {
    for (const row of (await entries()).values()) {
      if (row.version_id === 31) continue // Louisiana, left for the admin
      const { codes, problems } = parseCodeCell(row.raw_code, {
        system: row.code_system as 'revenue',
      })
      expect(problems, row.raw_code).toEqual([])
      expect(codes[0], row.raw_code).toMatchObject({
        codeNorm: row.code_norm,
        matchKind: row.match_kind,
        rangeEndNorm: row.range_end_norm,
      })
    }
  })

  it('keeps the rows that reference entries', async () => {
    expect(unifiedBefore).toHaveLength(3)
    expect(suggestionsBefore).toHaveLength(2)
    expect(await rowsOf('entry_unified')).toEqual(unifiedBefore)
    expect(await rowsOf('entry_federal_suggestions')).toEqual(suggestionsBefore)
  })

  it('keeps the search index in step with entries', async () => {
    await run(`INSERT INTO entries_fts (entries_fts, rank) VALUES ('integrity-check', 1)`)
    const { results } = await db
      .prepare(
        `SELECT rowid FROM entries_fts WHERE entries_fts MATCH 'code_norm:0065' ORDER BY rowid`,
      )
      .all<{ rowid: number }>()
    expect(results.map((r) => r.rowid)).toEqual([10, 11, 15, 21])
  })
})
