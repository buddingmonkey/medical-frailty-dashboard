import { z } from 'zod'

import { suggestionFromText } from './federal-suggestions'
import {
  type CodeSystem,
  codeSystems,
  federalCategories,
  type FederalCategory,
  federalCategorySchema,
  medicaidExpansionSchema,
  type Qualification,
  qualifications,
  type StateStatus,
  stateStatusSchema,
  versionStatusSchema,
} from './enums'

// Public, read-only API bodies (docs/architecture.md, "API shape"). Counts are entries of the
// published version: one entry may be a single code, a wildcard or a range.

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** A count for every value of an enum, zeros included, so the browser never guesses keys. */
function countsOf<const T extends readonly [string, ...string[]]>(values: T) {
  return z.object(
    Object.fromEntries(values.map((v) => [v, z.number().int().min(0)])) as Record<
      T[number],
      z.ZodNumber
    >,
  )
}

export function zeroCounts<T extends string>(values: readonly T[]): Record<T, number> {
  return Object.fromEntries(values.map((v) => [v, 0])) as Record<T, number>
}

export const publicStateSummarySchema = z.object({
  /** Two-letter postal code. */
  id: z.string().regex(/^[A-Z]{2}$/),
  /** Lowercase postal code, the page URL (`/states/ga`). */
  slug: z.string().regex(/^[a-z]{2}$/),
  name: z.string().min(1),
  fips: z.string().regex(/^\d{2}$/),
  status: stateStatusSchema,
  /**
   * The state's Medicaid expansion: full, partial (some adults through a waiver) or none.
   * H.R.1's work requirements, and so the medically frail exemption, apply to the expansion
   * group and to waiver coverage; an admin sets this on the Versions page.
   */
  medicaidExpansion: medicaidExpansionSchema,
  /** Null until the state's first list is published here. */
  published: z
    .object({
      versionNo: z.number().int().min(1),
      /** When the state published the list: the version's date, else its newest source's. */
      sourceDate: isoDate.nullable(),
      /** When we last changed the public data (publish or category mapping). */
      updatedAt: z.string().nullable(),
      totalEntries: z.number().int().min(0),
      bySystem: countsOf(codeSystems),
      /** An entry counts once under each of its federal categories: the sum can exceed the total. */
      byFederalCategory: countsOf(federalCategories),
      byQualification: countsOf(qualifications),
      /**
       * Every entry's federal category is confirmed: stated by the state (its own federal
       * category column), or confirmed by an admin (each placement in a unified category
       * reviewed, or, for an entry placed nowhere, a manual mapping or an override).
       */
      mappingsConfirmed: z.boolean(),
    })
    .nullable(),
})
export type PublicStateSummary = z.infer<typeof publicStateSummarySchema>

/**
 * The words above a state's category table, in the Vue page and the server-rendered HTML. How a
 * federal category is assigned is on About (`#review`), linked beside it. Shortened 2026-11-17
 * (docs/legal-review.md, Part 2).
 */
export const stateCategoriesIntro = (stateName: string): string =>
  `This table shows how ${stateName}’s own categories line up with the five federal categories in ` +
  'the law.'

/** Review status of federal categories the state published itself (Indiana's column). */
export const STATED_BY_STATE = 'Stated by the state'

/**
 * A state category row's review status (the "Review status" column). "Stated by the state":
 * the state's own list names the federal category. `suggestedFrom`: the reference states whose
 * lists suggested the row's federal category by code, "Not yet reviewed (suggested from
 * Indiana’s list)". Both provisional (docs/legal-review.md).
 */
export const reviewStatusText = (
  confirmed: boolean,
  stated = false,
  suggestedFrom: readonly string[] = [],
): string => {
  if (stated) return STATED_BY_STATE
  if (confirmed) return 'Reviewed'
  if (suggestedFrom.length > 0) return `Not yet reviewed (${suggestionFromText(suggestedFrom)})`
  return 'Not yet reviewed (automatic suggestion)'
}

/** On the home card when some of a state's mappings are not reviewed: the * on its federal counts. */
export const MAPPINGS_NOT_REVIEWED_NOTE =
  '* These counts include automatic suggestions that have not yet been reviewed.'

/** In the home map's card cell when no state is active (no hover or focus yet, and no list). */
export const MAP_CARD_PLACEHOLDER = 'Point at a state on the map, or tab to it, to see its list.'

/** What an entry is: a tooltip on "entries" on the home, states and state pages. */
export const ENTRY_DEFINITION =
  'An entry is one line of a state’s list: a single code, or a group of codes written with a ' +
  'wildcard or a range.'

/** Under the federal counts when an entry counts under more than one federal category. */
export const FEDERAL_OVERLAP_NOTE =
  'A code can count under more than one federal category, so these counts can add up to more ' +
  'than the number of entries.'

/** The federal counts add up to more than the entries (a code under two federal categories). */
export function federalCountsOverlap(p: {
  totalEntries: number
  byFederalCategory: Record<string, number>
}): boolean {
  return Object.values(p.byFederalCategory).reduce((sum, n) => sum + n, 0) > p.totalEntries
}

/** Body of `GET /api/public/states`: the 50 states and DC, by name. */
export const publicStatesResponseSchema = z.object({
  dataVersion: z.number().int().min(0),
  items: z.array(publicStateSummarySchema),
})
export type PublicStatesResponse = z.infer<typeof publicStatesResponseSchema>

/**
 * One of a state's own categories and a federal category its entries count under: one row per
 * federal category, so a category whose codes sit under two federal categories has two rows.
 */
export const publicStateCategorySchema = z.object({
  stateCategory: z.string(),
  stateSubcategory: z.string(),
  federalCategory: federalCategorySchema,
  /**
   * Confirmed: the state stated it, or an admin confirmed it (every placement reviewed, or, for
   * entries placed nowhere, a manual mapping or an override). Else a guess (CCSR group or
   * keyword).
   */
  confirmed: z.boolean(),
  /** Every entry of the row has this federal category because the state published it. */
  stated: z.boolean(),
  /**
   * Not confirmed, and every unconfirmed entry of the row takes this federal category from an
   * unreviewed suggestion by code: the reference states' names. Left out or empty otherwise.
   */
  suggestedFrom: z.array(z.string()).optional(),
  entries: z.number().int().min(0),
})
export type PublicStateCategory = z.infer<typeof publicStateCategorySchema>

/** A state whose list is like this one's (roadmap M5 step 7; `state_similarity`). */
export const similarStateSchema = z.object({
  id: z.string().regex(/^[A-Z]{2}$/),
  slug: z.string().regex(/^[a-z]{2}$/),
  name: z.string(),
  /** Full, partial (waiver) or no Medicaid expansion (`expansion.ts`). */
  medicaidExpansion: medicaidExpansionSchema,
  /** Jaccard index, 0–1, over both states' codes (docs/data-model.md, "Pair similarity"). */
  jaccard: z.number().min(0).max(1),
  shared: z.number().int().min(0),
  /** Codes only this page's state lists or covers, and only the other state. */
  onlyThis: z.number().int().min(0),
  onlyOther: z.number().int().min(0),
})
export type SimilarState = z.infer<typeof similarStateSchema>

/** How many similar states a state page lists. */
export const SIMILAR_STATES_SHOWN = 10

/** Body of `GET /api/public/states/:slug`. */
export const publicStateDetailResponseSchema = z.object({
  dataVersion: z.number().int().min(0),
  state: publicStateSummarySchema,
  /** Our notes on the state (Markdown, shown as text), or null. */
  notesMd: z.string().nullable(),
  /** The documents the published list was read from. */
  sources: z.array(
    z.object({
      title: z.string(),
      /** The state's public link; null when unknown. */
      url: z.url({ protocol: /^https?$/ }).nullable(),
      publisherDate: isoDate.nullable(),
      retrievedAt: z.string(),
      fileType: z.string(),
    }),
  ),
  /** Published and earlier published versions, newest first. Drafts never show. */
  versions: z.array(
    z.object({
      versionNo: z.number().int().min(1),
      status: versionStatusSchema.extract(['published', 'superseded']),
      publishedAt: z.string().nullable(),
      statePublishedDate: isoDate.nullable(),
      rowCount: z.number().int().min(0),
    }),
  ),
  categories: z.array(publicStateCategorySchema),
  /** The states with the most similar lists, most similar first; empty without a list. */
  similar: z.array(similarStateSchema).max(SIMILAR_STATES_SHOWN),
})
export type PublicStateDetail = z.infer<typeof publicStateDetailResponseSchema>

export type SystemCounts = Record<CodeSystem, number>
export type FederalCategoryCounts = Record<FederalCategory, number>
export type QualificationCounts = Record<Qualification, number>

// Wording and formatting shared by the Vue pages and the Worker's server-rendered HTML
// (docs/seo.md: both must show the same facts).

export const SITE_NAME = 'Medical Frailty Coding Dashboard'

/** One line about the site: the share image's text and the default description. */
export const SITE_TAGLINE =
  'Compare the code lists US states use to mark Medicaid members as medically frail.'

/**
 * The icons, web manifest and share image in apps/web/public (roadmap M8 step 4), written by
 * `node scripts/make-icons.ts`. Both apps/web/index.html and the Worker's HTML link them.
 */
export const SITE_ICONS = {
  svg: '/favicon.svg',
  png32: '/favicon-32.png',
  appleTouch: '/apple-touch-icon.png',
  manifest: '/site.webmanifest',
  icon192: '/icon-192.png',
  icon512: '/icon-512.png',
} as const

/** The browser chrome colour: the header colour of each theme (`--color-header`). */
export const THEME_COLORS = { light: '#0c2a59', dark: '#031b3f' } as const

/** The Open Graph / Twitter image. `og:image` is absolute: `${origin}${SHARE_IMAGE.path}`. */
export const SHARE_IMAGE = {
  path: '/og-image.png',
  type: 'image/png',
  width: 1200,
  height: 630,
  alt: `${SITE_NAME}: ${SITE_TAGLINE}`,
} as const

/** The site covers the 50 states and DC (project lead, 2026-11-01). */
export const STATES_AND_DC = 51

/** `4 of the 50 states and DC have a list on this site.` */
export const statesWithListText = (n: number): string =>
  `${formatCount(n)} of the 50 states and DC have a list on this site.`

/** The home page's introduction, in the Vue page and the server-rendered HTML. */
export const HOME_INTRO =
  'Medicaid members who are medically frail are excluded from the H.R.1 work requirements. ' +
  'States publish lists of the diagnosis and service codes they use to identify these members, ' +
  'and this site places those lists side by side. It does not decide anyone’s eligibility.'

/**
 * The footer of every page, in the Vue app and the server-rendered HTML, followed by a link to
 * the Disclaimer (`FOOTER_DISCLAIMER_LINK`). Shortened 2026-11-17 and set in full sentences the
 * same day (docs/legal-review.md, item 5).
 */
export const FOOTER_TEXT =
  'Codes are copied from each state’s published documents. This site is not an official source ' +
  'and does not determine eligibility. It holds no patient data.'

/** The link after `FOOTER_TEXT`. */
export const FOOTER_DISCLAIMER_LINK = { text: 'Disclaimer', href: '/disclaimer' } as const

/** The state pages' status line for a state without a list on this site. */
export function noListText(stateName: string, announced: boolean): string {
  return announced
    ? `${stateName} has announced a medical frailty code list; this site has not added it yet.`
    : `This site knows of no published medical frailty code list for ${stateName}.`
}

/** The captions of the state page's count tables. */
export const STATE_COUNT_CAPTIONS = {
  system: 'Entries by code system',
  federal: 'Entries by federal category',
  rule: 'Entries by the state’s rule on whether a code is enough by itself',
} as const

/** The state category table's last two headings and the link in each row. */
export const REVIEW_STATUS_HEADING = 'Review status'
export const COMPARE_THESE_CODES = 'Compare these codes'

/** The date a state put on its list, for the tables and cards. */
export const SOURCE_DATE_HEADING = 'Date on the state’s document'
export const NO_SOURCE_DATE = 'No date on the document'
/** When the list was added to (or last changed on) this site. */
export const ADDED_HEADING = 'Added to this site'

/** The source list's line: `PDF · state's date … · retrieved by this site …`. */
export function sourceDetailsText(s: {
  fileType: string
  publisherDate: string | null
  retrievedAt: string
}): string {
  return [
    s.fileType.toUpperCase(),
    s.publisherDate ? `state’s date ${formatDay(s.publisherDate)}` : null,
    `retrieved by this site ${formatDay(s.retrievedAt)}`,
  ]
    .filter((part) => part !== null)
    .join(' · ')
}

/** Status words for people, not the database: "published" means published on this site. */
export const stateStatusLabels: Record<StateStatus, string> = {
  published: 'List on this site',
  announced: 'List announced, not on this site yet',
  none: 'No list yet',
}

export const formatCount = (n: number): string => n.toLocaleString('en-US')

/** `2026-09-15` → "September 15, 2026", read as a calendar date (no time zone shift). */
export function formatDay(day: string): string {
  return new Date(`${day.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

/** Page titles, the same in the browser tab and the server-rendered HTML. */
export const pageTitles = {
  home: `${SITE_NAME}: compare state Medicaid medical frailty code lists`,
  state: (name: string) => `${name} medical frailty codes | ${SITE_NAME}`,
  notFound: `State not found | ${SITE_NAME}`,
  compare: `Compare single codes | ${SITE_NAME}`,
  overview: `How much of each category each state lists | ${SITE_NAME}`,
  categories: `Comparison categories | ${SITE_NAME}`,
  map: `One category, every state | ${SITE_NAME}`,
  statesLanding: `States side by side | ${SITE_NAME}`,
  drillDown: (label: string) => `${label} codes by state | ${SITE_NAME}`,
  categoryNotFound: `Category not found | ${SITE_NAME}`,
  statesCompare: (names: string) => `${names} medical frailty codes | ${SITE_NAME}`,
  statesCompareNotFound: `Comparison not found | ${SITE_NAME}`,
  states: `All states | ${SITE_NAME}`,
  /** The browser's 404 page for an address no route knows. */
  pageNotFound: `Page not found | ${SITE_NAME}`,
  /** Every admin page (they are `noindex` and behind Access, so one title is enough). */
  admin: `Admin | ${SITE_NAME}`,
}

/**
 * Meta descriptions of the pages with fixed words, the same in the browser and the
 * server-rendered HTML. Pages with their own (compare tabs, search, About) export it beside
 * their other words; pages built from data use the functions below.
 */
export const pageDescriptions = {
  home:
    'Compare the code lists US states use to identify medically frail Medicaid members, who ' +
    'are excluded from the H.R.1 work requirements.',
  states:
    'Every US state and DC: whether each has published a Medicaid medical frailty code list, ' +
    'how many entries it has, and the date on the state’s document.',
  notFound: 'There is no state at this address.',
  categoryNotFound: 'There is no published category at this address.',
  pageNotFound: 'There is no page at this address.',
  admin: 'The admin screens, behind Cloudflare Access.',
}

/** A state page's meta description. */
export function stateDescription(state: PublicStateDetail['state']): string {
  const p = state.published
  if (!p) return noListText(state.name, state.status === 'announced')
  return (
    `${state.name}’s Medicaid medical frailty code list: ${formatCount(p.totalEntries)} entries` +
    `${p.sourceDate ? `, state document dated ${formatDay(p.sourceDate)}` : ''}. Counts by code ` +
    'system and federal category, sources, version history and downloads.'
  )
}

/** A category drill-down's meta description: its definition, at most 300 characters. */
export const drillDescription = (definition: string): string =>
  definition.length > 300 ? `${definition.slice(0, 297)}…` : definition

/**
 * The main navigation, in order, for the Vue header and the server-rendered HTML. Add a page
 * here when it exists (Search in M6, About in M8), never before: a link must not 404.
 * `section` marks the link current on deeper pages too (`/states/ga` is under States).
 */
export const siteNav = [
  { label: 'Home', path: '/', section: false },
  { label: 'States', path: '/states', section: true },
  { label: 'Compare', path: '/compare', section: true },
  { label: 'Search', path: '/search', section: false },
  { label: 'About', path: '/about', section: false },
] as const

/** The nav entry a path belongs to, or null. */
export function siteNavCurrent(path: string): (typeof siteNav)[number] | null {
  return (
    siteNav.find((item) =>
      item.section ? path === item.path || path.startsWith(`${item.path}/`) : path === item.path,
    ) ?? null
  )
}

/** A state's own category for people: `Cancer › Solid`, or "(no category)". */
export function stateCategoryName(category: string, subcategory: string): string {
  if (category === '' && subcategory === '') return '(no category)'
  return subcategory === '' ? category : `${category} › ${subcategory}`
}
