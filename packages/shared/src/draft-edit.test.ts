import { describe, expect, it } from 'vitest'

import {
  draftBulkEditRequestSchema,
  draftEntriesQuerySchema,
  draftEntryEditSchema,
  recodeEntry,
} from './draft-edit'
import { draftCreateSchema } from './drafts'

describe('recodeEntry', () => {
  it('reads the raw code again in the new code system, with its padding', () => {
    expect(recodeEntry('100', 'revenue')).toEqual({
      ok: true,
      code: {
        codeNorm: '0100',
        matchKind: 'exact',
        rangeEndNorm: null,
        includesChildren: 0,
      },
    })
    expect(recodeEntry('F20.0', 'icd10cm')).toMatchObject({ ok: true, code: { codeNorm: 'F200' } })
  })

  it('refuses a code that does not fit the system, or a cell with more than one code', () => {
    expect(recodeEntry('F20.0', 'cpt')).toEqual({
      ok: false,
      message: '“F20.0” is not a code in this code system.',
    })
    expect(recodeEntry('F20.0, F31.0', 'icd10cm')).toEqual({
      ok: false,
      message: '“F20.0, F31.0” must hold exactly one code.',
    })
  })
})

describe('draft editing schemas', () => {
  it('copies from a version or restores from a backup, never both', () => {
    expect(draftCreateSchema.safeParse({ stateId: 'NH', fromVersionId: 4 }).success).toBe(true)
    const both = {
      stateId: 'NH',
      fromVersionId: 4,
      fromBackup: { writtenAt: 'x', environment: null, versionNo: 1, format: 2 },
    }
    expect(draftCreateSchema.safeParse(both).success).toBe(false)
  })

  it('reads the entries query from a query string, with a bounded page size', () => {
    expect(draftEntriesQuerySchema.parse({ page: '2', pageSize: '100' })).toMatchObject({
      page: 2,
      pageSize: 100,
    })
    expect(draftEntriesQuerySchema.parse({})).toMatchObject({ page: 1, pageSize: 50 })
    expect(draftEntriesQuerySchema.safeParse({ pageSize: '1000' }).success).toBe(false)
    expect(draftEntriesQuerySchema.safeParse({ codeSystem: 'nope' }).success).toBe(false)
  })

  it('takes either a change or a drop in a bulk edit, and a change names a field', () => {
    const filter = { part: 'DX Codes', qualificationValue: 'Y' }
    expect(
      draftBulkEditRequestSchema.safeParse({ filter, set: { qualification: 'needs_support' } })
        .success,
    ).toBe(true)
    expect(draftBulkEditRequestSchema.safeParse({ filter, drop: true }).success).toBe(true)
    expect(draftBulkEditRequestSchema.safeParse({ filter }).success).toBe(false)
    expect(draftBulkEditRequestSchema.safeParse({ filter, set: {} }).success).toBe(false)
    expect(
      draftBulkEditRequestSchema.safeParse({ filter, set: { qualification: 'x' }, drop: true })
        .success,
    ).toBe(false)
  })

  it('changes the tier in bulk, never to an empty one (UT)', () => {
    const filter = { stateCategory: 'Cardiology 2 Diagnoses (ICD-10-CM)' }
    expect(draftBulkEditRequestSchema.parse({ filter, set: { tier: ' Tier 2 ' } }).set).toEqual({
      tier: 'Tier 2',
    })
    expect(draftBulkEditRequestSchema.safeParse({ filter, set: { tier: ' ' } }).success).toBe(false)
  })

  it('edits one row by any of its editable fields', () => {
    expect(draftEntryEditSchema.safeParse({ rawCode: 'F20.1' }).success).toBe(true)
    expect(draftEntryEditSchema.safeParse({ descriptionPublished: null }).success).toBe(true)
    expect(draftEntryEditSchema.safeParse({}).success).toBe(false)
    expect(draftEntryEditSchema.safeParse({ codeNorm: 'F201' }).success).toBe(false)
  })
})
