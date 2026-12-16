// Correcting a draft without reading the source file again (docs/ingestion.md, "Correcting a
// published list"): copy a published version into a new draft (`fromVersionId` on
// `POST /api/admin/drafts`), list its entries by filter, then change them in bulk by the same
// filter or one row at a time. Every write is limited to a version whose status is 'draft'.
import { z } from 'zod'

import { MAX_CELL_LENGTH, parseCodeCell } from './codes'
import {
  type CodeSystem,
  codeSystemSchema,
  type MatchKind,
  matchKinds,
  qualificationBasisSchema,
  qualificationSchema,
} from './enums'

const id = z.number().int().positive()
const count = z.number().int().nonnegative()
const label = z.string().trim().max(200)

/**
 * Which entries of a draft a list or a bulk edit means. Every field left out matches all rows;
 * the fields given must all match. `stateSubcategory` and `qualificationValue` match '' for rows
 * that have none. `q` finds the text in the raw code, the normalized code or the published
 * description, ignoring case.
 */
export const draftEntryFilterSchema = z.object({
  /** The table or sheet of the source (`entries.source_part`), e.g. "DX Codes". */
  part: z.string().max(200).optional(),
  stateCategory: z.string().max(200).optional(),
  stateSubcategory: z.string().max(200).optional(),
  codeSystem: codeSystemSchema.optional(),
  qualification: qualificationSchema.optional(),
  /** The source cell the qualification rule read (`attributes_json.qualificationValue`), e.g. "Y". */
  qualificationValue: z.string().max(200).optional(),
  q: z.string().trim().max(200).optional(),
})
export type DraftEntryFilter = z.infer<typeof draftEntryFilterSchema>

/** Largest page of `GET /api/admin/drafts/:id/entries`. */
export const DRAFT_ENTRIES_MAX_PAGE_SIZE = 200

/** Query of `GET /api/admin/drafts/:id/entries`: the filter, then the page (from 1). */
export const draftEntriesQuerySchema = draftEntryFilterSchema.extend({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(DRAFT_ENTRIES_MAX_PAGE_SIZE).default(50),
})
export type DraftEntriesQuery = z.infer<typeof draftEntriesQuerySchema>

/** One entry of a draft, as the draft editor shows it. */
export const draftEntryItemSchema = z.object({
  id,
  sourceDocumentId: id,
  sourcePart: z.string(),
  /** Where the row is in the source ("DX Codes row 12"). */
  sourceLocator: z.string().nullable(),
  codeSystem: codeSystemSchema,
  rawCode: z.string(),
  codeNorm: z.string(),
  matchKind: z.enum(matchKinds),
  rangeEndNorm: z.string().nullable(),
  includesChildren: z.union([z.literal(0), z.literal(1)]).nullable(),
  descriptionPublished: z.string().nullable(),
  stateCategory: z.string(),
  stateSubcategory: z.string(),
  tier: z.string().nullable(),
  qualification: qualificationSchema,
  qualificationBasis: qualificationBasisSchema,
  /** '' when the source had no qualification cell. */
  qualificationValue: z.string(),
})
export type DraftEntryItem = z.infer<typeof draftEntryItemSchema>

/** Largest number of values one facet lists. */
export const DRAFT_FACET_MAX_VALUES = 500

const facetValues = z.array(z.object({ value: z.string(), count })).max(DRAFT_FACET_MAX_VALUES)

/**
 * The values of each filter and how many entries have them. Each facet applies every other
 * filter but not its own (the category facet leaves out category and subcategory), so a filter
 * menu lists the other values it could switch to. Values come sorted.
 */
export const draftEntryFacetsSchema = z.object({
  part: facetValues,
  category: z
    .array(z.object({ category: z.string(), subcategory: z.string(), count }))
    .max(DRAFT_FACET_MAX_VALUES),
  codeSystem: facetValues,
  qualification: facetValues,
  qualificationValue: facetValues,
})
export type DraftEntryFacets = z.infer<typeof draftEntryFacetsSchema>

/** Answer of `GET /api/admin/drafts/:id/entries`; `total` counts every entry the filter matches. */
export const draftEntriesResponseSchema = z.object({
  items: z.array(draftEntryItemSchema),
  total: count,
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  facets: draftEntryFacetsSchema,
})
export type DraftEntriesResponse = z.infer<typeof draftEntriesResponseSchema>

/**
 * The fields a bulk edit can set. A new code system reads every raw code again. A tier is text
 * as the state writes it ("Tier 2"), never empty.
 */
export const draftEntrySetSchema = z
  .strictObject({
    qualification: qualificationSchema.optional(),
    qualificationBasis: qualificationBasisSchema.optional(),
    codeSystem: codeSystemSchema.optional(),
    stateCategory: label.optional(),
    stateSubcategory: label.optional(),
    tier: label.min(1).optional(),
  })
  .refine((s) => Object.keys(s).length > 0, 'Name a field to change.')
export type DraftEntrySet = z.infer<typeof draftEntrySetSchema>

/**
 * Body of `POST /api/admin/drafts/:id/entries/bulk`: change (`set`) or drop (`drop: true`)
 * every entry the filter matches, in one atomic write. With `preview: true` nothing is written;
 * the answer says how many entries would change.
 */
export const draftBulkEditRequestSchema = z
  .strictObject({
    filter: draftEntryFilterSchema,
    set: draftEntrySetSchema.optional(),
    drop: z.literal(true).optional(),
    preview: z.boolean().default(false),
  })
  .refine((b) => (b.set === undefined) !== (b.drop === undefined), 'Send either set or drop.')
export type DraftBulkEditRequest = z.infer<typeof draftBulkEditRequestSchema>

/** Misfit rows listed in a bulk edit answer; `misfits` still counts all of them. */
export const DRAFT_MISFIT_SAMPLES = 20

/**
 * Answer of `POST /api/admin/drafts/:id/entries/bulk`. `matched`: entries the filter matches.
 * `changed`: entries that change (or, for a drop, are dropped); rows that already hold the new
 * values are left as they are. `misfits`: entries whose raw code does not fit the new code
 * system; they are left unchanged (every field), and the first ones are listed.
 */
export const draftBulkEditResponseSchema = z.object({
  preview: z.boolean(),
  matched: count,
  changed: count,
  misfits: count,
  misfitSamples: z
    .array(z.object({ id, rawCode: z.string(), message: z.string() }))
    .max(DRAFT_MISFIT_SAMPLES),
})
export type DraftBulkEditResponse = z.infer<typeof draftBulkEditResponseSchema>

/**
 * Body of `PATCH /api/admin/drafts/:id/entries/:entryId`: the bulk fields, plus the raw code
 * (read again in the entry's code system, or the new one sent with it) and the published
 * description (null clears it).
 */
export const draftEntryEditSchema = z
  .strictObject({
    qualification: qualificationSchema.optional(),
    qualificationBasis: qualificationBasisSchema.optional(),
    codeSystem: codeSystemSchema.optional(),
    stateCategory: label.optional(),
    stateSubcategory: label.optional(),
    rawCode: z.string().trim().min(1).max(200).optional(),
    descriptionPublished: z.string().max(MAX_CELL_LENGTH).nullable().optional(),
  })
  .refine((s) => Object.keys(s).length > 0, 'Name a field to change.')
export type DraftEntryEdit = z.infer<typeof draftEntryEditSchema>

/** Answer of `PATCH /api/admin/drafts/:id/entries/:entryId`: the entry as stored now. */
export const draftEntryEditResponseSchema = z.object({ item: draftEntryItemSchema })

/** Answer of `POST /api/admin/drafts/:id/entries/:entryId/drop`. */
export const draftEntryDropResponseSchema = z.object({ ok: z.literal(true) })

export interface RecodedEntry {
  codeNorm: string
  matchKind: MatchKind
  rangeEndNorm: string | null
  includesChildren: 0 | 1 | null
}

/**
 * A raw code read in a code system, as `validateDraftEntry` reads it: exactly one code, or a
 * message. Applies the system's shape and padding (revenue to 4 digits, DRG to 3).
 */
export function recodeEntry(
  rawCode: string,
  system: CodeSystem,
): { ok: true; code: RecodedEntry } | { ok: false; message: string } {
  const parsed = parseCodeCell(rawCode, { system })
  const [code] = parsed.codes
  if (parsed.problems.length > 0 || !code || parsed.codes.length !== 1) {
    return {
      ok: false,
      message:
        parsed.codes.length === 0 && parsed.problems.length === 1
          ? `“${rawCode}” is not a code in this code system.`
          : `“${rawCode}” must hold exactly one code.`,
    }
  }
  return {
    ok: true,
    code: {
      codeNorm: code.codeNorm,
      matchKind: code.matchKind,
      rangeEndNorm: code.rangeEndNorm,
      includesChildren: code.includesChildren,
    },
  }
}
