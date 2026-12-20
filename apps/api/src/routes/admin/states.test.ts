import { medicaidExpansionResponseSchema, stateListResponseSchema } from '@mfcd/shared'
import { env } from 'cloudflare:workers'
import { desc, eq } from 'drizzle-orm'
import { afterEach, describe, expect, it } from 'vitest'

import { createDb } from '../../db/client'
import { appMeta, auditLog, states } from '../../db/schema'
import { ADMIN, accessToken, call } from '../../test/access-fixtures'
import { send } from '../../test/draft-fixtures'

const db = createDb(env.DB)

// No resetDb here: this reads the rows migration 0003_seed_states put in a fresh database.
describe('GET /api/admin/states', () => {
  it('lists every state and DC from the seed migration, by name', async () => {
    const res = await call('/api/admin/states', { token: await accessToken() })
    const { items } = stateListResponseSchema.parse(await res.json())

    expect(items).toHaveLength(51)
    expect(items[0]).toEqual({ id: 'AL', name: 'Alabama', status: 'none' })
    expect(items.find((s) => s.id === 'DC')?.name).toBe('District of Columbia')
    expect(items.map((s) => s.name)).toEqual([...items.map((s) => s.name)].sort())
  })
})

// Medicaid expansion (project lead, 2026-12-19): an admin setting per state, never a list in code.
describe('GET and PUT /api/admin/states/:stateId/medicaid-expansion', () => {
  afterEach(async () => {
    await db.update(states).set({ medicaidExpansion: 'full' })
  })

  const dataVersion = async () =>
    Number(
      (await db.select().from(appMeta).where(eq(appMeta.key, 'data_version')))[0]?.value ?? '0',
    )

  it('sets the value, bumps the data version (public caches) and writes an audit row', async () => {
    const before = await dataVersion()
    const res = await send('PUT', '/api/admin/states/TX/medicaid-expansion', {
      medicaidExpansion: 'none',
    })

    expect(res.status).toBe(200)
    expect(medicaidExpansionResponseSchema.parse(await res.json())).toEqual({
      stateId: 'TX',
      medicaidExpansion: 'none',
    })
    const [tx] = await db.select().from(states).where(eq(states.id, 'TX'))
    expect(tx?.medicaidExpansion).toBe('none')
    expect(await dataVersion()).toBe(before + 1)
    const [audit] = await db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(1)
    expect(audit).toMatchObject({
      actorEmail: ADMIN,
      action: 'state.medicaid_expansion',
      target: 'state:TX',
    })
    expect(JSON.parse(audit?.detailsJson ?? '{}')).toEqual({ from: 'full', to: 'none' })
  })

  it('reads the stored value, full by default (migrations 0022, 0023)', async () => {
    const res = await call('/api/admin/states/TX/medicaid-expansion', {
      token: await accessToken(),
    })
    expect(medicaidExpansionResponseSchema.parse(await res.json())).toEqual({
      stateId: 'TX',
      medicaidExpansion: 'full',
    })
  })

  it('stores a partial expansion (a waiver)', async () => {
    const res = await send('PUT', '/api/admin/states/WI/medicaid-expansion', {
      medicaidExpansion: 'partial',
    })
    expect(res.status).toBe(200)
    const [wi] = await db.select().from(states).where(eq(states.id, 'WI'))
    expect(wi?.medicaidExpansion).toBe('partial')
    const [audit] = await db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(1)
    expect(JSON.parse(audit?.detailsJson ?? '{}')).toEqual({ from: 'full', to: 'partial' })
  })

  it('refuses a body that is not full, partial or none, and an unknown state', async () => {
    for (const medicaidExpansion of ['no', true, false]) {
      const bad = await send('PUT', '/api/admin/states/TX/medicaid-expansion', {
        medicaidExpansion,
      })
      expect(bad.status).toBe(400)
    }
    const unknown = await send('PUT', '/api/admin/states/ZZ/medicaid-expansion', {
      medicaidExpansion: 'none',
    })
    expect(unknown.status).toBe(404)
  })

  it('is behind Access', async () => {
    const res = await call('/api/admin/states/TX/medicaid-expansion', {
      method: 'PUT',
      body: { medicaidExpansion: 'none' },
    })
    expect(res.status).toBe(401)
  })
})
