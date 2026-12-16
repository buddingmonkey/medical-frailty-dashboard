// Migration 0020 (SNOMED CT, LOINC, place of service, type of bill, FDB MedID): rebuilds entries,
// condition_members and system_mappings to widen their code_system CHECKs, as 0019 did. Two tables
// reference entries with ON DELETE CASCADE, which D1 still runs inside a migration. So this test
// starts from an empty D1, applies 0000-0019, fills the rebuilt tables and every table that
// references them, applies 0020 and checks that every row of every table is still there,
// unchanged and with the same ids. Its own database, so it never meets migration-0019.test.ts.
import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'

const { TEST_MIGRATIONS, MIGRATION_DB_0020: db } = env as Env & {
  TEST_MIGRATIONS: D1Migration[]
  MIGRATION_DB_0020: D1Database
}
const before0020 = TEST_MIGRATIONS.filter((m) => m.name < '0020_')
const through0020 = TEST_MIGRATIONS.filter((m) => m.name < '0021_')

type Row = Record<string, unknown>

/** Every ordinary table, without D1's own, SQLite's own and the FTS shadow tables. */
async function tableNames(): Promise<string[]> {
  const { results } = await db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
         AND name NOT LIKE '_cf_%' AND name NOT LIKE '%_fts%' AND name <> 'd1_migrations'
       ORDER BY name`,
    )
    .all<{ name: string }>()
  return results.map((r) => r.name)
}

/** Every row of every table as JSON, in a stable order. */
async function snapshot(): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {}
  for (const name of await tableNames()) {
    const { results } = await db.prepare(`SELECT * FROM "${name}"`).all<Row>()
    out[name] = results.map((r) => JSON.stringify(r)).sort()
  }
  return out
}

async function schemaObjects(type: 'index' | 'trigger'): Promise<Row[]> {
  const { results } = await db
    .prepare(
      `SELECT name, tbl_name, sql FROM sqlite_master WHERE type = ? AND sql IS NOT NULL
       ORDER BY name`,
    )
    .bind(type)
    .all<Row>()
  return results
}

async function sequences(): Promise<Row[]> {
  const { results } = await db
    .prepare(`SELECT name, seq FROM sqlite_sequence WHERE name <> 'd1_migrations' ORDER BY name`)
    .all<Row>()
  return results
}

async function run(sql: string, ...binds: unknown[]) {
  await db
    .prepare(sql)
    .bind(...binds)
    .run()
}

/** Two states with a published and a draft list, as on production. Ids are sparse on purpose. */
async function seed() {
  await run(
    `INSERT INTO source_documents (id, state_id, title, file_type, sha256, r2_key, byte_size, uploaded_by)
     VALUES (11, 'LA', 'LA list', 'xlsx', 'sha-la', 'sources/LA/a.xlsx', 100, 'admin'),
            (12, 'CT', 'CT list', 'xlsx', 'sha-ct', 'sources/CT/a.xlsx', 200, 'admin')`,
  )
  await run(
    `INSERT INTO dataset_versions (id, state_id, version_no, status, created_by, row_count)
     VALUES (21, 'LA', 1, 'published', 'admin', 3), (22, 'CT', 1, 'published', 'admin', 2),
            (23, 'CT', 2, 'draft', 'admin', 1)`,
  )
  await run(
    `INSERT INTO version_sources (version_id, source_document_id) VALUES (21, 11), (22, 12)`,
  )
  await run(
    `INSERT INTO draft_parts (version_id, source_document_id, part, expected_entries,
                              invalid_row_count, named_state_ids_json)
     VALUES (23, 12, 'Sheet 1', 1, 0, '["CT"]')`,
  )
  await run(`UPDATE states SET status = 'published', published_version_id = 21 WHERE id = 'LA'`)
  await run(`UPDATE states SET status = 'published', published_version_id = 22 WHERE id = 'CT'`)
  await run(
    `INSERT INTO entries (id, version_id, code_system, raw_code, code_norm, match_kind,
       range_end_norm, includes_children, description_published, state_category,
       state_subcategory, tier, attributes_json, qualification, qualification_basis,
       source_document_id, source_locator, source_part, state_federal_categories)
     VALUES
       (5, 21, 'icd10cm', 'F20.0', 'F200', 'exact', NULL, 0, 'Paranoid schizophrenia', 'SMI', '',
        'A', '{"included":true,"flags":[]}', 'standalone', 'published', 11, 'row 2', 'Sheet 1',
        'disabling_mental_disorder'),
       (9, 21, 'icd10cm', 'C34.x', 'C34', 'prefix', NULL, 1, 'Lung cancer', 'Cancer', 'Lung',
        NULL, NULL, 'unknown', 'published', 11, 'row 3', 'Sheet 1', NULL),
       (42, 21, 'revenue', '912', '0912', 'exact', NULL, 0, NULL, 'Services', '', NULL, NULL,
        'needs_support', 'inferred', 11, NULL, '', NULL),
       (77, 22, 'ndc', '0054-0176-13', '00054017613', 'exact', NULL, 0, 'Sample tablet', 'SUD',
        '', NULL, NULL, 'unknown', 'published', 12, 'row 9', 'NDC', 'sud,serious_complex_medical'),
       (78, 22, 'cpt', '32851-32854', '32851', 'range', '32854', 0, 'Lung transplant', 'Tx', '',
        NULL, NULL, 'unknown', 'published', 12, 'row 10', 'CPT', NULL),
       (100, 23, 'hcpcs', 'J1234', 'J1234', 'exact', NULL, 0, 'Test drug', 'SUD', '', NULL,
        NULL, 'unknown', 'published', 12, NULL, 'Sheet 1', NULL),
       (120, 23, 'drg', '001', '001', 'exact', NULL, 0, 'Heart transplant', 'Tx', '', NULL,
        NULL, 'needs_support', 'published', 12, 'row 4', 'DRG Codes', NULL)`,
  )
  // A deleted entry leaves the AUTOINCREMENT counter above the highest id still present.
  await run(
    `INSERT INTO entries (id, version_id, code_system, raw_code, code_norm, state_category,
       source_document_id) VALUES (150, 23, 'icd10cm', 'F25', 'F25', 'SMI', 12)`,
  )
  await run(`DELETE FROM entries WHERE id = 150`)
  const unified = await db
    .prepare(`SELECT id FROM unified_categories ORDER BY id LIMIT 2`)
    .all<{ id: number }>()
  const [u1, u2] = unified.results.map((r) => r.id)
  await run(
    `INSERT INTO entry_unified (entry_id, unified_id, basis, reviewed)
     VALUES (5, ?1, 'mapping', 1), (9, ?1, 'by_code', 0), (9, ?2, 'mapping', 0), (77, ?2, 'mapping', 1)`,
    u1,
    u2,
  )
  await run(
    `INSERT INTO entry_federal_suggestions (entry_id, federal_category, level, reference_state_id,
       reviewed, reviewed_by, reviewed_at)
     VALUES (9, 'serious_complex_medical', 'category3', 'CT', 1, 'admin', '2026-11-20T00:00:00.000Z'),
            (42, 'sud', 'exact', 'CT', 0, NULL, NULL),
            (100, 'sud', 'chapter', 'LA', 0, NULL, NULL),
            (120, 'serious_complex_medical', 'exact', 'CT', 0, NULL, NULL)`,
  )
  await run(
    `INSERT INTO condition_members (id, group_id, code_system, match_kind, code_norm, range_end_norm)
     SELECT 900, id, 'revenue', 'exact', '0912', NULL FROM condition_groups ORDER BY id LIMIT 1`,
  )
  await run(
    `INSERT INTO system_mappings (state_id, code_system, federal_category, mapped_by, mapped_at)
     VALUES ('CT', 'ndc', 'sud', 'admin', '2026-11-21T00:00:00.000Z'),
            ('LA', 'revenue', 'state_specific', 'admin', '2026-11-22T00:00:00.000Z'),
            ('CT', 'drg', 'serious_complex_medical', 'admin', '2026-12-03T00:00:00.000Z')`,
  )
  await run(
    `INSERT INTO category_mappings (state_id, state_category, federal_category, method)
     VALUES ('LA', 'SMI', 'disabling_mental_disorder', 'manual')`,
  )
}

let before: Record<string, string[]>
let indexesBefore: Row[]
let triggersBefore: Row[]
let sequencesBefore: Row[]

beforeAll(async () => {
  await applyD1Migrations(db, before0020)
  await seed()
  before = await snapshot()
  indexesBefore = await schemaObjects('index')
  triggersBefore = await schemaObjects('trigger')
  sequencesBefore = await sequences()
  await applyD1Migrations(db, through0020)
})

describe('migration 0020: five more code systems (table rebuilds)', () => {
  it('ran on top of 0019', async () => {
    const { results } = await db
      .prepare(`SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 1`)
      .all<{ name: string }>()
    expect(results[0]?.name).toMatch(/^0020_/)
  })

  it('keeps every row of every table, with the same ids and values', async () => {
    expect(before['entries']).toHaveLength(7)
    expect(before['entry_unified']).toHaveLength(4)
    expect(before['entry_federal_suggestions']).toHaveLength(4)
    expect(before['system_mappings']).toHaveLength(3)
    expect((before['condition_members'] ?? []).length).toBeGreaterThan(1)
    expect(await snapshot()).toEqual(before)
  })

  it('keeps every index and trigger, and the AUTOINCREMENT counters', async () => {
    expect(await schemaObjects('index')).toEqual(indexesBefore)
    expect(await schemaObjects('trigger')).toEqual(triggersBefore)
    expect(await sequences()).toEqual(sequencesBefore)
    const next = await db
      .prepare(
        `INSERT INTO entries (version_id, code_system, raw_code, code_norm, state_category,
           source_document_id) VALUES (23, 'icd10cm', 'F25', 'F25', 'SMI', 12) RETURNING id`,
      )
      .first<{ id: number }>()
    expect(next?.id).toBe(151) // never 101: id 150 was used once
    await run(`DELETE FROM entries WHERE id = 151`)
  })

  it('leaves no copies behind and no broken foreign keys', async () => {
    expect((await tableNames()).filter((n) => n.startsWith('__'))).toEqual([])
    const { results } = await db.prepare(`PRAGMA foreign_key_check`).all()
    expect(results).toEqual([])
  })

  it('keeps the search index in step with entries', async () => {
    await run(`INSERT INTO entries_fts (entries_fts, rank) VALUES ('integrity-check', 1)`)
    const { results } = await db
      .prepare(`SELECT rowid FROM entries_fts WHERE entries_fts MATCH 'schizophrenia'`)
      .all<{ rowid: number }>()
    expect(results.map((r) => r.rowid)).toEqual([5])
  })

  it.each(['snomed', 'loinc', 'pos', 'tob', 'medid'])(
    'accepts %s in all three tables',
    async (system) => {
      const entry = await db
        .prepare(
          `INSERT INTO entries (version_id, code_system, raw_code, code_norm, state_category,
             source_document_id, description_published)
           VALUES (23, ?1, '12', '12', 'Services', 12, 'New system row') RETURNING id`,
        )
        .bind(system)
        .first<{ id: number }>()
      expect(entry?.id).toBeGreaterThan(150)
      await run(
        `INSERT INTO condition_members (group_id, code_system, match_kind, code_norm)
         SELECT id, ?1, 'exact', '12' FROM condition_groups ORDER BY id LIMIT 1`,
        system,
      )
      await run(
        `INSERT INTO system_mappings (state_id, code_system, federal_category, mapped_by)
         VALUES ('NC', ?1, 'state_specific', 'admin')`,
        system,
      )
    },
  )

  it('keeps the search index fed by the new rows, and still refuses unknown systems', async () => {
    const { results } = await db
      .prepare(`SELECT rowid FROM entries_fts WHERE entries_fts MATCH 'system'`)
      .all<{ rowid: number }>()
    expect(results).toHaveLength(5)
    await expect(
      run(
        `INSERT INTO entries (version_id, code_system, raw_code, code_norm, state_category,
           source_document_id) VALUES (23, 'icd9', '1', '1', 'X', 12)`,
      ),
    ).rejects.toThrow(/entries_code_system_check/)
    await expect(
      run(
        `INSERT INTO condition_members (group_id, code_system, match_kind, code_norm)
         SELECT id, 'icd9', 'exact', '1' FROM condition_groups ORDER BY id LIMIT 1`,
      ),
    ).rejects.toThrow(/condition_members_code_system_check/)
    await expect(
      run(
        `INSERT INTO system_mappings (state_id, code_system, federal_category, mapped_by)
         VALUES ('NH', 'icd10cm', 'sud', 'admin')`,
      ),
    ).rejects.toThrow(/system_mappings_code_system_check/)
  })

  it('keeps the state_federal_categories CHECK from 0016', async () => {
    await expect(
      run(`UPDATE entries SET state_federal_categories = 'sud,bogus' WHERE id = 5`),
    ).rejects.toThrow(/entries_state_federal_categories_check/)
  })
})
