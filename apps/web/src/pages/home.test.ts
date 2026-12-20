import {
  codeSystems,
  FEDERAL_OVERLAP_NOTE,
  MAPPINGS_NOT_REVIEWED_NOTE,
  MAP_CARD_PLACEHOLDER,
  NO_EXPANSION_MARKER,
  NO_EXPANSION_OWN_PROGRAM_TEXT,
  NO_EXPANSION_TEXT,
  PARTIAL_EXPANSION_MARKER,
  PARTIAL_EXPANSION_TEXT,
  federalCategories,
  type PublicStateSummary,
  qualifications,
  TILE_MAP_HEADING,
  TILE_MAP_HOME_LINK,
  zeroCounts,
} from '@mfcd/shared'
import { screen, within } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import '../test/ui-sdk-stubs'
import { server } from '../test/msw-server'
import { renderRoute } from '../test/render-route'

// Home page (roadmap M3 step 2): the state map, its summary card and the table view.

const georgia: PublicStateSummary = {
  id: 'GA',
  slug: 'ga',
  name: 'Georgia',
  fips: '13',
  medicaidExpansion: 'full',
  status: 'published',
  published: {
    versionNo: 2,
    sourceDate: '2026-09-15',
    updatedAt: '2026-11-02T10:00:00.000Z',
    totalEntries: 6047,
    bySystem: { ...zeroCounts(codeSystems), icd10cm: 6000, hcpcs: 47 },
    byFederalCategory: { ...zeroCounts(federalCategories), sud: 47, unmapped: 6000 },
    byQualification: { ...zeroCounts(qualifications), standalone: 6047 },
    mappingsConfirmed: false,
  },
}

const montana: PublicStateSummary = {
  id: 'MT',
  slug: 'mt',
  name: 'Montana',
  fips: '30',
  medicaidExpansion: 'full',
  status: 'announced',
  published: null,
}

const alabama: PublicStateSummary = {
  id: 'AL',
  slug: 'al',
  name: 'Alabama',
  fips: '01',
  medicaidExpansion: 'full',
  status: 'none',
  published: null,
}

// Has not adopted Medicaid expansion (an admin setting): no list, hatched grey on the map.
const texas: PublicStateSummary = {
  id: 'TX',
  slug: 'tx',
  name: 'Texas',
  fips: '48',
  medicaidExpansion: 'none',
  status: 'none',
  published: null,
}

// Without expansion, yet a list from its own program: a published list wins.
const georgiaOwn: PublicStateSummary = { ...georgia, medicaidExpansion: 'none' }

// A partial expansion through a waiver: it needs a list like any other state.
const wisconsin: PublicStateSummary = {
  id: 'WI',
  slug: 'wi',
  name: 'Wisconsin',
  fips: '55',
  medicaidExpansion: 'partial',
  status: 'none',
  published: null,
}

function serve(items: PublicStateSummary[]) {
  server.use(http.get('/api/public/states', () => HttpResponse.json({ dataVersion: 3, items })))
}

describe('home page', () => {
  it('draws a link for each state, named with its status', async () => {
    serve([alabama, georgia, montana])

    await renderRoute('/')

    const map = await screen.findByRole('group', {
      name: 'Map of state medical frailty code lists',
    })
    const ga = within(map).getByRole('link', { name: 'Georgia: list on this site, 6,047 entries' })
    expect(ga.getAttribute('href')).toBe('/states/ga')
    expect(
      within(map).getByRole('link', { name: 'Montana: list announced, not on this site yet' }),
    ).toBeTruthy()
    expect(within(map).getByRole('link', { name: 'Alabama: no list yet' })).toBeTruthy()
    // States the API did not send are still drawn (the 50 states and DC).
    expect(within(map).getAllByRole('link')).toHaveLength(51)
    expect(screen.getByText('1 of the 50 states and DC have a list on this site.')).toBeTruthy()
  })

  it('shows no generic hover tooltip on the map (an SVG title would); the card names the state', async () => {
    serve([alabama, georgia, montana])
    await renderRoute('/')
    const map = await screen.findByRole('group', {
      name: 'Map of state medical frailty code lists',
    })
    expect(map.querySelector('title')).toBeNull()
    expect(map.querySelector('[title]')).toBeNull()
  })

  it('shows a state’s counts when it gets keyboard focus', async () => {
    serve([alabama, georgia, montana])
    const user = userEvent.setup()
    await renderRoute('/')
    const map = await screen.findByRole('group', {
      name: 'Map of state medical frailty code lists',
    })
    const ga = within(map).getByRole('link', { name: /^Georgia/ })

    while (document.activeElement !== ga) await user.tab()

    const card = screen.getByRole('region', { name: 'Georgia' })
    expect(card.textContent).toContain('6,047 entries')
    expect(card.textContent).toContain('ICD-10-CM6,000')
    expect(card.textContent).toContain('HCPCS Level II47')
    expect(card.textContent).toContain('Substance use disorder47')
    expect(card.textContent).toContain('Not yet classified6,000')
    expect(card.textContent).toContain('September 15, 2026')
    expect(card.textContent).toContain('By federal category*')
    expect(card.textContent).toContain(MAPPINGS_NOT_REVIEWED_NOTE)
    expect(card.textContent).not.toContain(FEDERAL_OVERLAP_NOTE)
    expect(
      within(card).getByRole('link', { name: 'See Georgia’s list' }).getAttribute('href'),
    ).toBe('/states/ga')
  })

  it('says when a code counts under more than one federal category', async () => {
    const p = georgia.published
    if (!p) throw new Error('fixture has no list')
    const byFederalCategory = { ...p.byFederalCategory, serious_complex_medical: 5 }
    serve([{ ...georgia, published: { ...p, byFederalCategory } }])
    const user = userEvent.setup()
    await renderRoute('/')
    const map = await screen.findByRole('group', {
      name: 'Map of state medical frailty code lists',
    })
    const ga = within(map).getByRole('link', { name: /^Georgia/ })
    while (document.activeElement !== ga) await user.tab()
    expect(screen.getByRole('region', { name: 'Georgia' }).textContent).toContain(
      FEDERAL_OVERLAP_NOTE,
    )
  })

  // The card's height used to follow the active state, so the map moved under the pointer and
  // could "bounce" (project lead, 2026-11-03). Every state's card now sits in one grid cell, so
  // the cell is always as tall as the tallest one; only the active card is visible.
  it('renders every state’s card in one cell and exposes only the active one', async () => {
    serve([alabama, georgia, montana])
    const user = userEvent.setup()
    await renderRoute('/')
    const map = await screen.findByRole('group', {
      name: 'Map of state medical frailty code lists',
    })

    const stack = screen.getByTestId('state-card-stack')

    // Before any hover: the first state with a list, as before.
    expect(within(stack).getAllByRole('region')).toHaveLength(1)
    expect(within(stack).getByRole('region', { name: 'Georgia' })).toBeTruthy()

    await user.hover(within(map).getByRole('link', { name: /^Montana/ }))

    expect(within(stack).getAllByRole('region')).toHaveLength(1)
    expect(within(stack).getByRole('region', { name: 'Montana' })).toBeTruthy()
    expect(within(stack).queryByRole('region', { name: 'Georgia' })).toBeNull()

    // Every state's card is in the DOM (the sizers), hidden from assistive technology.
    for (const name of ['Alabama', 'Georgia', 'Montana']) {
      const headings = within(stack).getAllByRole('heading', { name, hidden: true })
      expect(headings.length, name).toBeGreaterThanOrEqual(1)
    }
    const sizers = stack.querySelectorAll('[data-sizer]')
    expect(sizers).toHaveLength(3)
    for (const sizer of sizers) {
      expect(sizer.getAttribute('aria-hidden')).toBe('true')
      expect(sizer.hasAttribute('inert')).toBe(true)
      expect(sizer.classList.contains('invisible')).toBe(true)
    }
    // Their links cannot be reached: only the visible card's link is accessible.
    expect(within(stack).getAllByRole('link')).toHaveLength(1)
    // Heading ids stay unique.
    const ids = [...stack.querySelectorAll('h2')].map((h) => h.id)
    expect(new Set(ids).size).toBe(ids.length)
    // The placeholder keeps its place in the cell, hidden.
    const placeholder = within(stack).getByText(MAP_CARD_PLACEHOLDER)
    expect(placeholder.classList.contains('invisible')).toBe(true)
    expect(placeholder.getAttribute('aria-hidden')).toBe('true')
  })

  it('shows the placeholder when no state is active', async () => {
    serve([alabama, montana])
    await renderRoute('/')
    await screen.findByRole('group', { name: 'Map of state medical frailty code lists' })

    const stack = screen.getByTestId('state-card-stack')
    expect(within(stack).queryByRole('region')).toBeNull()
    const placeholder = within(stack).getByText(MAP_CARD_PLACEHOLDER)
    expect(placeholder.classList.contains('invisible')).toBe(false)
    expect(placeholder.hasAttribute('aria-hidden')).toBe(false)
  })

  it('shows the same data as a table', async () => {
    serve([alabama, georgia, montana])
    const user = userEvent.setup()
    await renderRoute('/')

    await user.click(await screen.findByRole('button', { name: 'Table' }))

    expect(screen.getByRole('button', { name: 'Table' }).getAttribute('aria-pressed')).toBe('true')
    expect(
      screen.queryByRole('group', { name: 'Map of state medical frailty code lists' }),
    ).toBeNull()
    const table = screen.getByRole('table', { name: 'State medical frailty code lists' })
    // The entries tooltip button must not leak into the column's name.
    expect(within(table).getByRole('columnheader', { name: 'Entries' })).toBeTruthy()
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((r) => r.querySelector('th')?.textContent.trim())).toEqual([
      'Alabama',
      'Georgia',
      'Montana',
    ])
    const gaRow = rows[1]
    if (!gaRow) throw new Error('no Georgia row')
    expect(gaRow.textContent).toContain('List on this site')
    expect(gaRow.textContent).toContain('6,047')
    expect(gaRow.textContent).toContain('September 15, 2026')
    expect(within(gaRow).getByRole('link', { name: 'Georgia' }).getAttribute('href')).toBe(
      '/states/ga',
    )
  })

  it('hatches a state without Medicaid expansion and without a list, and says so in words', async () => {
    serve([alabama, georgiaOwn, texas])
    await renderRoute('/')

    const map = await screen.findByRole('group', {
      name: 'Map of state medical frailty code lists',
    })
    const tx = within(map).getByRole('link', {
      name: 'Texas: No Medicaid expansion',
    })
    const fill = tx.querySelector('path')?.getAttribute('fill') ?? ''
    expect(fill).toMatch(/^url\(#.+\)$/)
    expect(document.getElementById(fill.slice(5, -1))?.tagName.toLowerCase()).toBe('pattern')
    // A published list wins: normal colour, and the name still says it.
    const ga = within(map).getByRole('link', {
      name: 'Georgia: list on this site, 6,047 entries, has not adopted Medicaid expansion',
    })
    expect(ga.querySelector('path')?.getAttribute('fill')).toBeNull()
    expect(within(map).getByRole('link', { name: 'Alabama: no list yet' })).toBeTruthy()

    // The card says it once: the note, not a status line repeating it.
    await userEvent.setup().hover(tx)
    const card = screen.getByRole('region', { name: 'Texas' })
    expect(card.textContent).toContain(NO_EXPANSION_TEXT)
    expect(card.textContent).not.toContain(NO_EXPANSION_MARKER)

    const key = screen.getByRole('list', { name: 'Map key' })
    expect(key.textContent).toContain(NO_EXPANSION_MARKER)
    // Georgia counts too: the number is every state without expansion, list or not.
    expect(screen.getByText(/of the 50 states and DC have a list/).textContent).toContain(
      '2 states have not adopted Medicaid expansion.',
    )
  })

  it('leaves the key and the count alone when every state has adopted expansion', async () => {
    serve([alabama, georgia])
    await renderRoute('/')

    const key = await screen.findByRole('list', { name: 'Map key' })
    expect(key.textContent).not.toContain(NO_EXPANSION_MARKER)
    expect(screen.queryByText(/have not adopted|has not adopted/)).toBeNull()
  })

  it('marks states without expansion in the table once per row, with the reason in a tooltip', async () => {
    serve([alabama, georgiaOwn, texas])
    const user = userEvent.setup()
    await renderRoute('/')
    await user.click(await screen.findByRole('button', { name: 'Table' }))

    const table = screen.getByRole('table', { name: 'State medical frailty code lists' })
    const rows = within(table).getAllByRole('row').slice(1)
    const [al, ga, tx] = rows
    if (!al || !ga || !tx) throw new Error('missing rows')
    expect(within(al).queryByRole('button', { name: NO_EXPANSION_MARKER })).toBeNull()
    expect(
      within(ga).getByRole('button', {
        name: NO_EXPANSION_MARKER,
        description: NO_EXPANSION_OWN_PROGRAM_TEXT,
      }),
    ).toBeTruthy()
    expect(ga.textContent).toContain('List on this site')
    // Without a list, the status cell says it; no marker beside the name as well.
    expect(within(tx).queryByRole('button', { name: NO_EXPANSION_MARKER })).toBeNull()
    expect(tx.textContent.split(NO_EXPANSION_MARKER).length).toBe(2)
  })

  it('draws a partial expansion like a state without a list yet, and counts it apart', async () => {
    serve([alabama, georgia, texas, wisconsin])
    const user = userEvent.setup()
    await renderRoute('/')

    const map = await screen.findByRole('group', {
      name: 'Map of state medical frailty code lists',
    })
    const wi = within(map).getByRole('link', {
      name: 'Wisconsin: no list yet, partial Medicaid expansion',
    })
    expect(wi.querySelector('path')?.getAttribute('fill')).toBeNull()
    expect(screen.getByText(/of the 50 states and DC have a list/).textContent).toBe(
      '1 of the 50 states and DC have a list on this site. 1 state has not adopted Medicaid ' +
        'expansion, and 1 has a partial expansion through a waiver.',
    )

    await user.hover(wi)
    const card = screen.getByRole('region', { name: 'Wisconsin' })
    expect(card.textContent).toContain('No list yet')
    expect(card.textContent.split(PARTIAL_EXPANSION_TEXT).length).toBe(2)

    await user.click(screen.getByRole('button', { name: 'Table' }))
    const table = screen.getByRole('table', { name: 'State medical frailty code lists' })
    const row = within(table).getByRole('row', { name: /Wisconsin/ })
    expect(
      within(row).getByRole('button', {
        name: PARTIAL_EXPANSION_MARKER,
        description: PARTIAL_EXPANSION_TEXT,
      }),
    ).toBeTruthy()
    expect(row.textContent).toContain('No list yet')
  })

  it('says so when the states cannot be loaded', async () => {
    server.use(
      http.get('/api/public/states', () => HttpResponse.json({ error: 'x' }, { status: 500 })),
    )

    await renderRoute('/')

    expect((await screen.findByRole('alert')).textContent).toContain('could not be loaded')
  })
})

// The tile map moved to the Map tab (project lead, 2026-11-03; compare/map.test.ts). Home links
// to it, and old `/?category=` links follow it there.
describe('home page and the tile map', () => {
  it('links to the Map tab and has no tile map of its own', async () => {
    let overviewRequested = false
    server.use(
      http.get('/api/public/overview', () => {
        overviewRequested = true
        return HttpResponse.json({ dataVersion: 3, categories: [], states: [] })
      }),
    )
    serve([georgia])
    await renderRoute('/')

    await screen.findByText('1 of the 50 states and DC have a list on this site.')
    const link = screen.getByRole('link', { name: TILE_MAP_HOME_LINK })
    expect(link.getAttribute('href')).toBe('/compare/map')
    expect(screen.queryByRole('heading', { name: TILE_MAP_HEADING })).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'Category' })).toBeNull()
    expect(overviewRequested).toBe(false)
  })

  it('sends an old /?category= link to the Map tab, keeping the query', async () => {
    serve([georgia])
    const { router } = await renderRoute('/?category=psychoses&x=1')
    expect(router.currentRoute.value.fullPath).toBe('/compare/map?category=psychoses&x=1')
  })

  it('does not redirect a link without ?category=', async () => {
    serve([georgia])
    const { router } = await renderRoute('/?x=1')
    expect(router.currentRoute.value.fullPath).toBe('/?x=1')
  })
})
