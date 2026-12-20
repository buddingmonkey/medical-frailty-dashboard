// Migration 0023 (partial Medicaid expansion): `states.medicaid_expansion` was a boolean (0022);
// it becomes text, `full` | `partial` | `none`. The stored values must carry over: true becomes
// `full`, false becomes `none`. No state becomes `partial` here: an admin sets that. This test
// starts from an empty D1, applies 0000-0022, sets some states to false, applies 0023 and checks
// every state. Its own database, so it never meets the other migration tests.
import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'

const { TEST_MIGRATIONS, MIGRATION_DB_0023: db } = env as Env & {
  TEST_MIGRATIONS: D1Migration[]
  MIGRATION_DB_0023: D1Database
}
const before0023 = TEST_MIGRATIONS.filter((m) => m.name < '0023_')
const through0023 = TEST_MIGRATIONS.filter((m) => m.name < '0024_')

let before = new Map<string, Record<string, unknown>>()

beforeAll(async () => {
  await applyD1Migrations(db, before0023)
  await db.prepare(`UPDATE states SET medicaid_expansion = false WHERE id IN ('TX', 'FL')`).run()
  const { results } = await db.prepare('SELECT * FROM states').all()
  before = new Map(results.map((r) => [String(r['id']), r]))
  await applyD1Migrations(db, through0023)
})

describe('migration 0023', () => {
  it('maps true to full and false to none, for every state', async () => {
    const { results } = await db
      .prepare('SELECT id, medicaid_expansion FROM states ORDER BY id')
      .all<{ id: string; medicaid_expansion: unknown }>()
    expect(results.length).toBe(51)
    for (const r of results) {
      const was = before.get(r.id)?.['medicaid_expansion']
      expect(r.medicaid_expansion).toBe(was === 1 ? 'full' : 'none')
    }
    expect(results.find((r) => r.id === 'TX')?.medicaid_expansion).toBe('none')
    expect(results.find((r) => r.id === 'OH')?.medicaid_expansion).toBe('full')
  })

  it('keeps every other column of every state', async () => {
    const { results } = await db.prepare('SELECT * FROM states').all()
    const without = (row: Record<string, unknown>) =>
      Object.fromEntries(Object.entries(row).filter(([k]) => k !== 'medicaid_expansion'))
    for (const r of results) {
      expect(without(r)).toEqual(without(before.get(String(r['id'])) ?? {}))
    }
  })

  it('gives a new state full expansion', async () => {
    await db
      .prepare(`INSERT INTO states (id, slug, name, fips) VALUES ('ZZ', 'zz', 'Test', '99')`)
      .run()
    const row = await db
      .prepare(`SELECT medicaid_expansion FROM states WHERE id = 'ZZ'`)
      .first<{ medicaid_expansion: string }>()
    expect(row?.medicaid_expansion).toBe('full')
  })
})
