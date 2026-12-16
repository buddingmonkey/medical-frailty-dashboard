import {
  type CodeSystem,
  DRAFT_FACET_MAX_VALUES,
  DRAFT_MISFIT_SAMPLES,
  type DraftEntryFilter,
  type DraftEntrySet,
  draftBulkEditRequestSchema,
  draftBulkEditResponseSchema,
  draftEntriesQuerySchema,
  draftEntriesResponseSchema,
  draftEntryDropResponseSchema,
  draftEntryEditResponseSchema,
  draftEntryEditSchema,
  draftEntryItemSchema,
  idParamSchema,
  recodeEntry,
} from '@mfcd/shared'
import { and, asc, eq, type SQL, sql } from 'drizzle-orm'
import { Hono } from 'hono'

import { createDb, type Db } from '../../db/client'
import { draftParts, entries } from '../../db/schema'
import type { AppEnv } from '../../types'
import { auditInsertWhileDraft, findVersion, rowCountUpdate } from './drafts'
import { actorOf, notFound } from './request'

// The draft editor's API (docs/ingestion.md, "Correcting a published list"), mounted at
// /api/admin/drafts behind requireAdmin and adminWriteGuard. Lists a draft's entries by filter,
// changes or drops them in bulk by the same filter, or one at a time. Every write is limited to
// the draft's own entries and runs only while its status is 'draft'; reads work on any version.

/** Rows per `UPDATE … FROM json_each(?)`: one bound JSON parameter each. */
const ROWS_PER_UPDATE = 500

const notDraft = {
  error: 'This version is no longer a draft, so it cannot change. Copy it into a new draft.',
}

/** True while the version is a draft, checked inside each write statement. */
const stillDraft = (versionId: number) =>
  sql`(SELECT status FROM dataset_versions WHERE id = ${versionId}) = 'draft'`

/** `attributes_json.qualificationValue`, '' when the row has none. */
const qualificationValueSql = sql`coalesce(json_extract(entries.attributes_json, '$.qualificationValue'), '')`

type FilterKey = keyof DraftEntryFilter

/** LIKE pattern for `text` anywhere, with % and _ taken literally (ESCAPE '\'). */
const containing = (text: string) => `%${text.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`

/**
 * The filter as SQL on `entries` (written out by name, so it also works in a subquery under
 * another table). `omit` leaves out filters, for a facet's own dimension.
 */
function filterSql(versionId: number, f: DraftEntryFilter, omit: FilterKey[] = []): SQL {
  const use = (key: FilterKey) => f[key] !== undefined && f[key] !== '' && !omit.includes(key)
  const has = (key: FilterKey) => f[key] !== undefined && !omit.includes(key)
  const parts: SQL[] = [sql`entries.version_id = ${versionId}`]
  if (has('part')) parts.push(sql`entries.source_part = ${f.part}`)
  if (has('stateCategory')) parts.push(sql`entries.state_category = ${f.stateCategory}`)
  if (has('stateSubcategory')) parts.push(sql`entries.state_subcategory = ${f.stateSubcategory}`)
  if (has('codeSystem')) parts.push(sql`entries.code_system = ${f.codeSystem}`)
  if (has('qualification')) parts.push(sql`entries.qualification = ${f.qualification}`)
  if (has('qualificationValue')) parts.push(sql`${qualificationValueSql} = ${f.qualificationValue}`)
  if (use('q')) {
    const q = f.q ?? ''
    const like = containing(q)
    const norm = containing(q.toUpperCase().replace(/[.\s]/g, ''))
    parts.push(sql`(entries.raw_code LIKE ${like} ESCAPE '\\'
      OR entries.code_norm LIKE ${norm} ESCAPE '\\'
      OR entries.description_published LIKE ${like} ESCAPE '\\')`)
  }
  return sql.join(parts, sql` AND `)
}

const itemColumns = {
  id: entries.id,
  sourceDocumentId: entries.sourceDocumentId,
  sourcePart: entries.sourcePart,
  sourceLocator: entries.sourceLocator,
  codeSystem: entries.codeSystem,
  rawCode: entries.rawCode,
  codeNorm: entries.codeNorm,
  matchKind: entries.matchKind,
  rangeEndNorm: entries.rangeEndNorm,
  includesChildren: entries.includesChildren,
  descriptionPublished: entries.descriptionPublished,
  stateCategory: entries.stateCategory,
  stateSubcategory: entries.stateSubcategory,
  tier: entries.tier,
  qualification: entries.qualification,
  qualificationBasis: entries.qualificationBasis,
  qualificationValue: sql<string>`${qualificationValueSql}`,
}

/** A facet: each value of `column` and its entries, under every filter but `omit`. */
function facet(db: Db, versionId: number, f: DraftEntryFilter, column: SQL, omit: FilterKey[]) {
  return db
    .select({ value: sql<string>`CAST(${column} AS TEXT)`, count: sql<number>`count(*)` })
    .from(entries)
    .where(filterSql(versionId, f, omit))
    .groupBy(column)
    .orderBy(column)
    .limit(DRAFT_FACET_MAX_VALUES)
}

/** True for a row where some field of `set` differs. */
function differs(set: Omit<DraftEntrySet, 'codeSystem'>): SQL {
  const column = {
    qualification: sql`entries.qualification`,
    qualificationBasis: sql`entries.qualification_basis`,
    stateCategory: sql`entries.state_category`,
    stateSubcategory: sql`entries.state_subcategory`,
    tier: sql`entries.tier`,
  } as const
  const parts = (Object.keys(column) as (keyof typeof column)[])
    .filter((key) => set[key] !== undefined)
    .map((key) => sql`${column[key]} IS NOT ${set[key]}`)
  return parts.length === 0 ? sql`0` : sql`(${sql.join(parts, sql` OR `)})`
}

interface Recoded {
  id: number
  codeSystem: CodeSystem
  codeNorm: string
  matchKind: string
  rangeEndNorm: string | null
  includesChildren: number | null
  qualification: string
  qualificationBasis: string
  stateCategory: string
  stateSubcategory: string
  tier: string | null
}

/** The rows' new values in chunks of `UPDATE entries … FROM json_each(?)`. */
function recodeUpdates(db: Db, versionId: number, rows: Recoded[]) {
  const statements = []
  for (let i = 0; i < rows.length; i += ROWS_PER_UPDATE) {
    const chunk = JSON.stringify(
      rows
        .slice(i, i + ROWS_PER_UPDATE)
        .map((r) => [
          r.id,
          r.codeSystem,
          r.codeNorm,
          r.matchKind,
          r.rangeEndNorm,
          r.includesChildren,
          r.qualification,
          r.qualificationBasis,
          r.stateCategory,
          r.stateSubcategory,
          r.tier,
        ]),
    )
    statements.push(
      db
        .update(entries)
        .set({
          codeSystem: sql`j.cs`,
          codeNorm: sql`j.norm`,
          matchKind: sql`j.mk`,
          rangeEndNorm: sql`j.re`,
          includesChildren: sql`j.ic`,
          qualification: sql`j.q`,
          qualificationBasis: sql`j.qb`,
          stateCategory: sql`j.cat`,
          stateSubcategory: sql`j.sub`,
          tier: sql`j.tier`,
        })
        .from(
          sql`(SELECT json_extract(value, '$[0]') AS id, json_extract(value, '$[1]') AS cs,
              json_extract(value, '$[2]') AS norm, json_extract(value, '$[3]') AS mk,
              json_extract(value, '$[4]') AS re, json_extract(value, '$[5]') AS ic,
              json_extract(value, '$[6]') AS q, json_extract(value, '$[7]') AS qb,
              json_extract(value, '$[8]') AS cat, json_extract(value, '$[9]') AS sub,
              json_extract(value, '$[10]') AS tier
            FROM json_each(${chunk})) AS j`,
        )
        .where(
          and(
            sql`${entries.id} = j.id`,
            // Unary + keeps SQLite off the version index, so it finds each row by its id instead
            // of reading the version's rows once per JSON row (70 s for 11,000 rows).
            sql`+${entries.versionId} = ${versionId}`,
            stillDraft(versionId),
          ),
        ),
    )
  }
  return statements
}

export const draftEntriesRoute = new Hono<AppEnv>()
  .get('/:id/entries', async (c) => {
    const id = idParamSchema.safeParse(c.req.param('id'))
    if (!id.success) return notFound(c)
    const query = draftEntriesQuerySchema.safeParse(c.req.query())
    if (!query.success) return c.json({ error: 'Invalid query' }, 400)
    const db = createDb(c.env.DB)
    const version = await findVersion(db, id.data)
    if (!version) return notFound(c)
    const { page, pageSize, ...f } = query.data
    const [total, items, parts, categories, systems, qualifications, values] = await db.batch([
      db
        .select({ n: sql<number>`count(*)` })
        .from(entries)
        .where(filterSql(version.id, f)),
      db
        .select(itemColumns)
        .from(entries)
        .where(filterSql(version.id, f))
        .orderBy(asc(entries.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      facet(db, version.id, f, sql`entries.source_part`, ['part']),
      db
        .select({
          category: entries.stateCategory,
          subcategory: entries.stateSubcategory,
          count: sql<number>`count(*)`,
        })
        .from(entries)
        .where(filterSql(version.id, f, ['stateCategory', 'stateSubcategory']))
        .groupBy(entries.stateCategory, entries.stateSubcategory)
        .orderBy(asc(entries.stateCategory), asc(entries.stateSubcategory))
        .limit(DRAFT_FACET_MAX_VALUES),
      facet(db, version.id, f, sql`entries.code_system`, ['codeSystem']),
      facet(db, version.id, f, sql`entries.qualification`, ['qualification']),
      facet(db, version.id, f, qualificationValueSql, ['qualificationValue']),
    ])
    return c.json(
      draftEntriesResponseSchema.parse({
        items,
        total: total[0]?.n ?? 0,
        page,
        pageSize,
        facets: {
          part: parts,
          category: categories,
          codeSystem: systems,
          qualification: qualifications,
          qualificationValue: values,
        },
      }),
    )
  })

  // One atomic change (or drop) of every entry the filter matches; `preview` writes nothing.
  .post('/:id/entries/bulk', async (c) => {
    const id = idParamSchema.safeParse(c.req.param('id'))
    if (!id.success) return notFound(c)
    const body = draftBulkEditRequestSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid change' }, 400)
    const db = createDb(c.env.DB)
    const version = await findVersion(db, id.data)
    if (!version) return notFound(c)
    if (version.status !== 'draft') return c.json(notDraft, 409)
    const { filter, set, preview } = body.data
    const where = filterSql(version.id, filter)
    const [matched] = await db
      .select({ n: sql<number>`count(*)` })
      .from(entries)
      .where(where)
    const audit = (details: Record<string, unknown>) =>
      auditInsertWhileDraft(db, version.id, {
        actorEmail: actorOf(c),
        action: 'draft.edit',
        target: `version:${String(version.id)}`,
        details,
      })
    const answer = (changed: number, misfits: { id: number; rawCode: string; message: string }[]) =>
      c.json(
        draftBulkEditResponseSchema.parse({
          preview,
          matched: matched?.n ?? 0,
          changed,
          misfits: misfits.length,
          misfitSamples: misfits.slice(0, DRAFT_MISFIT_SAMPLES),
        }),
      )

    if (!set) {
      // Drop: each part's expected count goes down by its dropped rows first, so the checks
      // still see a whole upload.
      const changed = matched?.n ?? 0
      if (preview || changed === 0) return answer(changed, [])
      await db.batch([
        db
          .update(draftParts)
          .set({
            expectedEntries: sql`draft_parts.expected_entries - (SELECT count(*) FROM entries
              WHERE ${where} AND entries.source_document_id = draft_parts.source_document_id
                AND entries.source_part = draft_parts.part)`,
          })
          .where(and(eq(draftParts.versionId, version.id), stillDraft(version.id))),
        db.delete(entries).where(and(where, stillDraft(version.id))),
        rowCountUpdate(db, version.id),
        audit({ filter, drop: true, changed }),
      ])
      return answer(changed, [])
    }

    const { codeSystem, ...plain } = set
    if (codeSystem === undefined) {
      const [changing] = await db
        .select({ n: sql<number>`count(*)` })
        .from(entries)
        .where(and(where, differs(plain)))
      const changed = changing?.n ?? 0
      if (preview || changed === 0) return answer(changed, [])
      await db.batch([
        db
          .update(entries)
          .set(plain)
          .where(and(where, differs(plain), stillDraft(version.id))),
        rowCountUpdate(db, version.id),
        audit({ filter, set, changed }),
      ])
      return answer(changed, [])
    }

    // A new code system: each raw code is read again in it; rows it does not fit stay as they
    // are (every field), and are reported.
    const rows = await db
      .select({
        id: entries.id,
        codeSystem: entries.codeSystem,
        rawCode: entries.rawCode,
        codeNorm: entries.codeNorm,
        matchKind: entries.matchKind,
        rangeEndNorm: entries.rangeEndNorm,
        includesChildren: entries.includesChildren,
        qualification: entries.qualification,
        qualificationBasis: entries.qualificationBasis,
        stateCategory: entries.stateCategory,
        stateSubcategory: entries.stateSubcategory,
        tier: entries.tier,
      })
      .from(entries)
      .where(where)
      .orderBy(asc(entries.id))
    const misfits: { id: number; rawCode: string; message: string }[] = []
    const updates: Recoded[] = []
    for (const r of rows) {
      let code = {
        codeNorm: r.codeNorm,
        matchKind: r.matchKind as string,
        rangeEndNorm: r.rangeEndNorm,
        includesChildren: r.includesChildren,
      }
      if (r.codeSystem !== codeSystem) {
        const recoded = recodeEntry(r.rawCode, codeSystem)
        if (!recoded.ok) {
          misfits.push({ id: r.id, rawCode: r.rawCode, message: recoded.message })
          continue
        }
        code = recoded.code
      }
      const next: Recoded = {
        id: r.id,
        codeSystem,
        ...code,
        qualification: plain.qualification ?? r.qualification,
        qualificationBasis: plain.qualificationBasis ?? r.qualificationBasis,
        stateCategory: plain.stateCategory ?? r.stateCategory,
        stateSubcategory: plain.stateSubcategory ?? r.stateSubcategory,
        tier: plain.tier ?? r.tier,
      }
      const same = (Object.keys(next) as (keyof Recoded)[]).every((k) => next[k] === r[k])
      if (!same) updates.push(next)
    }
    if (preview || updates.length === 0) return answer(updates.length, misfits)
    const [first, ...rest] = recodeUpdates(db, version.id, updates)
    if (first) {
      await db.batch([
        first,
        ...rest,
        rowCountUpdate(db, version.id),
        audit({ filter, set, changed: updates.length, misfits: misfits.length }),
      ])
    }
    return answer(updates.length, misfits)
  })

  .patch('/:id/entries/:entryId', async (c) => {
    const id = idParamSchema.safeParse(c.req.param('id'))
    const entryId = idParamSchema.safeParse(c.req.param('entryId'))
    if (!id.success || !entryId.success) return notFound(c)
    const body = draftEntryEditSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid change' }, 400)
    const db = createDb(c.env.DB)
    const version = await findVersion(db, id.data)
    if (!version) return notFound(c)
    const [row] = await db
      .select()
      .from(entries)
      .where(and(eq(entries.id, entryId.data), eq(entries.versionId, version.id)))
    if (!row) return notFound(c)
    if (version.status !== 'draft') return c.json(notDraft, 409)

    const { rawCode, codeSystem, ...rest } = body.data
    const values: Partial<typeof entries.$inferInsert> = { ...rest }
    if (rawCode !== undefined || codeSystem !== undefined) {
      const raw = rawCode ?? row.rawCode
      const system = codeSystem ?? row.codeSystem
      const recoded = recodeEntry(raw, system)
      if (!recoded.ok) return c.json({ error: recoded.message }, 400)
      Object.assign(values, { rawCode: raw, codeSystem: system, ...recoded.code })
    }
    const [, , updated] = await db.batch([
      db
        .update(entries)
        .set(values)
        .where(
          and(eq(entries.id, row.id), eq(entries.versionId, version.id), stillDraft(version.id)),
        ),
      rowCountUpdate(db, version.id),
      db.select(itemColumns).from(entries).where(eq(entries.id, row.id)),
      auditInsertWhileDraft(db, version.id, {
        actorEmail: actorOf(c),
        action: 'draft.edit_row',
        target: `version:${String(version.id)}`,
        details: { entryId: row.id, locator: row.sourceLocator, set: body.data },
      }),
    ])
    return c.json(
      draftEntryEditResponseSchema.parse({ item: draftEntryItemSchema.parse(updated[0]) }),
    )
  })

  .post('/:id/entries/:entryId/drop', async (c) => {
    const id = idParamSchema.safeParse(c.req.param('id'))
    const entryId = idParamSchema.safeParse(c.req.param('entryId'))
    if (!id.success || !entryId.success) return notFound(c)
    const db = createDb(c.env.DB)
    const version = await findVersion(db, id.data)
    if (!version) return notFound(c)
    const [row] = await db
      .select({
        id: entries.id,
        sourceDocumentId: entries.sourceDocumentId,
        sourcePart: entries.sourcePart,
        sourceLocator: entries.sourceLocator,
      })
      .from(entries)
      .where(and(eq(entries.id, entryId.data), eq(entries.versionId, version.id)))
    if (!row) return notFound(c)
    if (version.status !== 'draft') return c.json(notDraft, 409)
    await db.batch([
      db
        .update(draftParts)
        .set({ expectedEntries: sql`${draftParts.expectedEntries} - 1` })
        .where(
          and(
            eq(draftParts.versionId, version.id),
            eq(draftParts.sourceDocumentId, row.sourceDocumentId),
            eq(draftParts.part, row.sourcePart),
            stillDraft(version.id),
          ),
        ),
      db
        .delete(entries)
        .where(
          and(eq(entries.id, row.id), eq(entries.versionId, version.id), stillDraft(version.id)),
        ),
      rowCountUpdate(db, version.id),
      auditInsertWhileDraft(db, version.id, {
        actorEmail: actorOf(c),
        action: 'draft.edit_row',
        target: `version:${String(version.id)}`,
        details: { entryId: row.id, locator: row.sourceLocator, drop: true },
      }),
    ])
    return c.json(draftEntryDropResponseSchema.parse({ ok: true }))
  })
