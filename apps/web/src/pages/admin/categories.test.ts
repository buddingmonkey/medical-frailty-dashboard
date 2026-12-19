import { screen, waitFor, within } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { server } from '../../test/msw-server'
import { renderRoute } from '../../test/render-route'

const chapters = Array.from({ length: 22 }, (_, i) => ({
  chapter: i + 1,
  title:
    i === 4 ? 'Mental, Behavioral and Neurodevelopmental disorders' : `Chapter ${String(i + 1)}`,
  publishedEntries: i === 4 ? 120 : 0,
  draftEntries: 0,
  override: null,
}))

const data = {
  categories: [
    {
      stateCategory: 'SMI',
      stateSubcategory: '',
      publishedEntries: 200,
      draftEntries: 0,
      placedEntries: 150,
      placedFederal: ['disabling_mental_disorder', 'serious_complex_medical'],
      statedEntries: 0,
      statedFederal: [],
      mapping: {
        federalCategory: 'disabling_mental_disorder',
        method: 'auto',
        confidence: 0.9,
        mappedBy: null,
        mappedAt: '2026-11-02T15:00:00.000Z',
      },
      suggestion: { federalCategory: 'disabling_mental_disorder', keyword: 'smi', confidence: 0.9 },
    },
    {
      stateCategory: 'SUD',
      stateSubcategory: '',
      publishedEntries: 50,
      draftEntries: 0,
      placedEntries: 0,
      placedFederal: [],
      statedEntries: 0,
      statedFederal: [],
      mapping: {
        federalCategory: 'sud',
        method: 'manual',
        confidence: null,
        mappedBy: 'admin@example.org',
        mappedAt: '2026-11-02T15:00:00.000Z',
      },
      suggestion: { federalCategory: 'sud', keyword: 'sud', confidence: 0.9 },
    },
    {
      stateCategory: 'Miscellaneous',
      stateSubcategory: '',
      publishedEntries: 10,
      draftEntries: 2,
      placedEntries: 0,
      placedFederal: [],
      statedEntries: 4,
      statedFederal: ['blind_or_disabled'],
      mapping: null,
      suggestion: null,
    },
    {
      // In open drafts only: publish has not stored its guess yet, and confirming it moves no
      // published entry.
      stateCategory: 'Tier 2',
      stateSubcategory: '',
      publishedEntries: 0,
      draftEntries: 3,
      placedEntries: 0,
      placedFederal: [],
      statedEntries: 0,
      statedFederal: [],
      mapping: null,
      suggestion: { federalCategory: 'state_specific', keyword: 'tier', confidence: 0.5 },
    },
    {
      // A suggestion with published entries and no stored mapping: its entries are unmapped
      // now, so confirming it is a change and needs the preview.
      stateCategory: 'Cancer',
      stateSubcategory: '',
      publishedEntries: 5,
      draftEntries: 0,
      placedEntries: 0,
      placedFederal: [],
      statedEntries: 0,
      statedFederal: [],
      mapping: null,
      suggestion: {
        federalCategory: 'serious_complex_medical',
        keyword: 'cancer',
        confidence: 0.9,
      },
    },
  ],
  chapters,
  // Connecticut-like: NDC and HCPCS entries in the blank category.
  systems: [
    {
      codeSystem: 'hcpcs',
      publishedEntries: 25,
      draftEntries: 0,
      override: {
        federalCategory: 'sud',
        mappedBy: 'admin@example.org',
        mappedAt: '2026-11-21T15:00:00.000Z',
      },
    },
    { codeSystem: 'ndc', publishedEntries: 374, draftEntries: 2, override: null },
  ],
}

const previewBody = (token: string) => ({
  token,
  changes: [
    {
      kind: 'category',
      stateCategory: 'SMI',
      stateSubcategory: '',
      chapter: null,
      to: 'sud',
      entries: 200,
      moves: [{ from: 'disabling_mental_disorder', to: 'sud', n: 50 }],
      movingTotal: 50,
      already: 0,
      alreadyIn: [],
      stated: { n: 0, federal: [] },
      placed: { n: 150, federal: ['serious_complex_medical'] },
      chapterOverride: [],
      sample: [
        {
          code: 'F20.0',
          description: 'Paranoid schizophrenia',
          from: ['disabling_mental_disorder'],
          to: ['sud'],
        },
      ],
      draftEntries: 3,
    },
    {
      kind: 'category',
      stateCategory: 'Miscellaneous',
      stateSubcategory: '',
      chapter: null,
      to: 'sud',
      entries: 10,
      moves: [{ from: 'unmapped', to: 'sud', n: 10 }],
      movingTotal: 10,
      already: 0,
      alreadyIn: [],
      stated: { n: 0, federal: [] },
      placed: { n: 0, federal: [] },
      chapterOverride: [],
      sample: [],
      draftEntries: 0,
    },
  ],
  totals: [
    { federalCategory: 'sud', before: 50, after: 110 },
    { federalCategory: 'disabling_mental_disorder', before: 50, after: 0 },
  ],
})

function fakeApi(options: { staleFirst?: boolean } = {}) {
  const saves: unknown[] = []
  const chapterSaves: { path: string; body: unknown }[] = []
  const previews: unknown[] = []
  const remaps: unknown[] = []
  server.use(
    http.post('/api/admin/states/LA/categories/preview', async ({ request }) => {
      previews.push(await request.json())
      return HttpResponse.json(previewBody(`token-${String(previews.length)}`))
    }),
    http.post('/api/admin/states/LA/categories/remap', async ({ request }) => {
      remaps.push(await request.json())
      if (options.staleFirst === true && remaps.length === 1) {
        return HttpResponse.json({ error: 'Changed' }, { status: 409 })
      }
      return HttpResponse.json({ ok: true })
    }),
    http.get('/api/admin/whoami', () => HttpResponse.json({ email: 'admin@example.org' })),
    http.get('/api/admin/watch', () => HttpResponse.json({ items: [] })),
    http.get('/api/admin/states', () =>
      HttpResponse.json({ items: [{ id: 'LA', name: 'Louisiana', status: 'published' }] }),
    ),
    http.get('/api/admin/states/LA/categories', () => HttpResponse.json(data)),
    http.put('/api/admin/states/LA/categories', async ({ request }) => {
      saves.push(await request.json())
      return HttpResponse.json({ ok: true })
    }),
    http.put('/api/admin/states/LA/chapters/:chapter', async ({ request }) => {
      chapterSaves.push({ path: new URL(request.url).pathname, body: await request.json() })
      return HttpResponse.json({ ok: true })
    }),
  )
  return { saves, chapterSaves, previews, remaps }
}

let user: ReturnType<typeof userEvent.setup>

async function open() {
  user = userEvent.setup()
  await renderRoute('/admin/categories')
  await screen.findByRole('option', { name: 'Louisiana' })
  await user.selectOptions(screen.getByLabelText('State'), 'LA')
  return screen.findByRole('table', { name: 'Categories of Louisiana' })
}

const rowOf = (table: HTMLElement, name: string) => {
  const row = within(table).getByRole('rowheader', { name }).closest('tr')
  if (!row) throw new Error(`no row ${name}`)
  return row
}

describe('/admin/categories', () => {
  it('shows each category’s mapping, and how many an admin has confirmed', async () => {
    fakeApi()
    const table = await open()
    expect(screen.getByText(/^5 categories:/).textContent).toMatch(
      /5 categories:\s*1 confirmed\s*2 guessed\s*2 not mapped/,
    )
    expect(within(rowOf(table, 'SMI')).getByText(/^Guess \d+%$/)).toBeTruthy()
    expect(within(rowOf(table, 'SMI')).getByText('“smi”')).toBeTruthy()
    expect(within(rowOf(table, 'SUD')).getByText('Confirmed')).toBeTruthy()
    expect(within(rowOf(table, 'SUD')).getByText(/^admin@example.org/)).toBeTruthy()
    expect(within(rowOf(table, 'Miscellaneous')).getByText('Not mapped')).toBeTruthy()
    expect(
      within(rowOf(table, 'Miscellaneous')).getByText('4 of 12 entries are classified by code.'),
    ).toBeTruthy()
  })

  it('says no mapping is needed when every entry has a federal category by code', async () => {
    fakeApi()
    server.use(
      http.get('/api/admin/states/LA/categories', () =>
        HttpResponse.json({
          ...data,
          categories: data.categories.map((c) =>
            c.stateCategory === 'Miscellaneous' ? { ...c, statedEntries: 12 } : c,
          ),
        }),
      ),
    )
    const table = await open()
    expect(within(rowOf(table, 'Miscellaneous')).getByText('Not needed')).toBeTruthy()
    expect(
      within(rowOf(table, 'Miscellaneous')).getByText('All entries are classified by code.'),
    ).toBeTruthy()
  })

  it('says which entries follow their unified categories instead of this mapping', async () => {
    fakeApi()
    const table = await open()
    expect(rowOf(table, 'SMI').textContent).toContain(
      '150 follow their unified categories: Disabling mental disorder; Serious or complex medical condition',
    )
    expect(rowOf(table, 'SUD').textContent).not.toContain('unified')
  })

  it('says which entries the state gave their own federal category', async () => {
    fakeApi()
    const table = await open()
    expect(rowOf(table, 'Miscellaneous').textContent).toContain(
      '4 stated by the state: Blind or disabled',
    )
    expect(rowOf(table, 'SMI').textContent).not.toContain('stated by the state')
  })

  it('confirms a stored guess at once, since no entry moves', async () => {
    const { saves, previews } = fakeApi()
    const table = await open()
    await user.click(within(rowOf(table, 'SMI')).getByRole('button', { name: 'Confirm SMI' }))
    expect(saves).toEqual([
      {
        items: [
          {
            stateCategory: 'SMI',
            stateSubcategory: '',
            federalCategory: 'disabling_mental_disorder',
          },
        ],
      },
    ])
    expect(previews).toEqual([])
    await waitFor(() => {
      expect(document.activeElement).toBe(
        within(rowOf(table, 'SMI')).getByRole('button', { name: 'Confirm SMI' }),
      )
    })
  })

  it('previews one row’s change as a one-item remap before saving it', async () => {
    const { saves, previews, remaps } = fakeApi()
    const table = await open()
    const row = rowOf(table, 'Miscellaneous')
    await user.selectOptions(
      within(row).getByLabelText('Federal category for Miscellaneous'),
      'state_specific',
    )
    await user.click(within(row).getByRole('button', { name: 'Preview change for Miscellaneous' }))
    const region = await screen.findByRole('region', { name: 'Check the remap before saving' })
    const one = {
      categories: [
        { stateCategory: 'Miscellaneous', stateSubcategory: '', federalCategory: 'state_specific' },
      ],
      chapters: [],
    }
    expect(previews).toEqual([one])
    await within(region).findByText(/50 entries will move/)
    await user.click(within(region).getByRole('button', { name: 'Save remap' }))
    expect(await screen.findByText('Remapped 1 item in Louisiana.')).toBeTruthy()
    expect(remaps).toEqual([{ ...one, token: 'token-1' }])
    expect(saves).toEqual([])
    await waitFor(() => {
      expect(document.activeElement).toBe(
        within(rowOf(table, 'Miscellaneous')).getByRole('button', { name: /Miscellaneous$/ }),
      )
    })
  })

  it('returns focus to the row’s button when its preview is cancelled', async () => {
    fakeApi()
    const table = await open()
    const row = rowOf(table, 'Miscellaneous')
    await user.selectOptions(
      within(row).getByLabelText('Federal category for Miscellaneous'),
      'state_specific',
    )
    const button = within(row).getByRole('button', { name: 'Preview change for Miscellaneous' })
    await user.click(button)
    const region = await screen.findByRole('region', { name: 'Check the remap before saving' })
    await user.click(within(region).getByRole('button', { name: 'Cancel' }))
    expect(document.activeElement).toBe(button)
  })

  it('confirms every guess that moves no published entry at once, as many as the summary says', async () => {
    const { saves, previews } = fakeApi()
    await open()
    expect(screen.getByText('2 guessed')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Confirm all 2 guesses' }))
    expect(saves).toEqual([
      {
        items: [
          {
            stateCategory: 'SMI',
            stateSubcategory: '',
            federalCategory: 'disabling_mental_disorder',
          },
          { stateCategory: 'Tier 2', stateSubcategory: '', federalCategory: 'state_specific' },
        ],
      },
    ])
    expect(previews).toEqual([])
  })

  it('hides "Confirm all" when the summary counts no guesses', async () => {
    fakeApi()
    server.use(
      http.get('/api/admin/states/LA/categories', () =>
        HttpResponse.json({
          ...data,
          categories: data.categories.filter((c) => !['SMI', 'Tier 2'].includes(c.stateCategory)),
        }),
      ),
    )
    await open()
    expect(screen.getByText(/^3 categories:/).textContent).toMatch(
      /3 categories:\s*1 confirmed\s*0 guessed\s*2 not mapped/,
    )
    expect(screen.queryByRole('button', { name: /Confirm all/ })).toBeNull()
  })

  it('confirms a draft-only category at once, and previews a suggestion with published entries', async () => {
    const { saves, previews } = fakeApi()
    const table = await open()
    await user.click(within(rowOf(table, 'Tier 2')).getByRole('button', { name: 'Confirm Tier 2' }))
    expect(saves).toEqual([
      {
        items: [
          { stateCategory: 'Tier 2', stateSubcategory: '', federalCategory: 'state_specific' },
        ],
      },
    ])
    await user.click(
      within(rowOf(table, 'Cancer')).getByRole('button', { name: 'Preview change for Cancer' }),
    )
    await screen.findByRole('region', { name: 'Check the remap before saving' })
    expect(previews).toHaveLength(1)
  })

  it('previews a chapter override change before saving it', async () => {
    const { chapterSaves, previews } = fakeApi()
    await open()
    const chaptersTable = screen.getByRole('table', { name: 'ICD-10-CM chapters' })
    expect(within(chaptersTable).getAllByRole('row')).toHaveLength(2)
    const button = within(chaptersTable).getByRole('button', {
      name: 'Preview change for chapter 5',
    })
    expect((button as HTMLButtonElement).disabled).toBe(true)
    await user.selectOptions(
      within(chaptersTable).getByLabelText(/Override for chapter 5/),
      'disabling_mental_disorder',
    )
    await user.click(button)
    const region = await screen.findByRole('region', { name: 'Check the remap before saving' })
    expect(previews).toEqual([
      { categories: [], chapters: [{ chapter: 5, federalCategory: 'disabling_mental_disorder' }] },
    ])
    await user.click(within(region).getByRole('button', { name: 'Cancel' }))
    expect(button).toBe(document.activeElement)
    expect(chapterSaves).toEqual([])
  })

  it('lists the code systems with their entries, and previews an override before saving it', async () => {
    const { previews, remaps } = fakeApi()
    await open()
    const systemsTable = screen.getByRole('table', { name: 'Code systems other than ICD-10-CM' })
    const rows = within(systemsTable).getAllByRole('row')
    expect(rows).toHaveLength(3)
    expect(within(rowOf(systemsTable, 'NDC')).getByText('376')).toBeTruthy()
    expect(
      within(systemsTable).getByLabelText<HTMLSelectElement>('Override for HCPCS Level II').value,
    ).toBe('sud')
    const button = within(systemsTable).getByRole('button', {
      name: 'Preview change for NDC',
    })
    expect((button as HTMLButtonElement).disabled).toBe(true)
    await user.selectOptions(within(systemsTable).getByLabelText('Override for NDC'), 'sud')
    await user.click(button)
    const region = await screen.findByRole('region', { name: 'Check the remap before saving' })
    expect(previews).toEqual([
      { categories: [], chapters: [], systems: [{ codeSystem: 'ndc', federalCategory: 'sud' }] },
    ])
    await user.click(within(region).getByRole('button', { name: 'Save remap' }))
    await waitFor(() => {
      expect(remaps).toEqual([
        {
          categories: [],
          chapters: [],
          systems: [{ codeSystem: 'ndc', federalCategory: 'sud' }],
          token: 'token-1',
        },
      ])
    })
  })

  it('previews removing a code-system override', async () => {
    const { previews } = fakeApi()
    await open()
    const systemsTable = screen.getByRole('table', { name: 'Code systems other than ICD-10-CM' })
    await user.selectOptions(within(systemsTable).getByLabelText('Override for HCPCS Level II'), '')
    await user.click(
      within(systemsTable).getByRole('button', { name: 'Preview change for HCPCS Level II' }),
    )
    await screen.findByRole('region', { name: 'Check the remap before saving' })
    expect(previews).toEqual([
      { categories: [], chapters: [], systems: [{ codeSystem: 'hcpcs', federalCategory: null }] },
    ])
  })

  it('previews a bulk remap of the selected categories, then saves it with the token', async () => {
    const { previews, remaps, saves } = fakeApi()
    const table = await open()
    await user.click(within(rowOf(table, 'SMI')).getByRole('checkbox', { name: 'Select SMI' }))
    await user.click(
      within(rowOf(table, 'Miscellaneous')).getByRole('checkbox', { name: 'Select Miscellaneous' }),
    )
    expect(screen.getByText('2 selected')).toBeTruthy()
    await user.selectOptions(
      screen.getByLabelText('Federal category for the selected categories'),
      'sud',
    )
    await user.click(screen.getByRole('button', { name: 'Preview remap' }))
    const region = await screen.findByRole('region', { name: 'Check the remap before saving' })
    expect(previews).toEqual([
      {
        categories: [
          { stateCategory: 'SMI', stateSubcategory: '', federalCategory: 'sud' },
          { stateCategory: 'Miscellaneous', stateSubcategory: '', federalCategory: 'sud' },
        ],
        chapters: [],
      },
    ])
    expect(
      await within(region).findByText(
        '50 entries will move from Disabling mental disorder to Substance use disorder.',
      ),
    ).toBeTruthy()
    expect(
      within(region).getByText(
        '150 stay in Serious or complex medical condition because they are placed in a published unified category.',
      ),
    ).toBeTruthy()
    expect(within(region).getByText('And 3 entries in open drafts.')).toBeTruthy()
    expect(within(region).getByRole('rowheader', { name: 'F20.0' })).toBeTruthy()
    expect(document.activeElement?.textContent).toContain('Check the remap before saving')
    expect(saves).toEqual([])

    await user.click(within(region).getByRole('button', { name: 'Save remap' }))
    expect(await screen.findByText('Remapped 2 items in Louisiana.')).toBeTruthy()
    expect(remaps).toEqual([{ ...(previews[0] as object), token: 'token-1' }])
    expect(screen.queryByRole('region', { name: 'Check the remap before saving' })).toBeNull()
  })

  it('selects every category of the state at once, and cancels without saving', async () => {
    const { remaps } = fakeApi()
    const table = await open()
    await user.click(screen.getByRole('checkbox', { name: 'Select all 5 categories of Louisiana' }))
    expect(screen.getByText('5 selected')).toBeTruthy()
    expect(
      within(table)
        .getAllByRole('checkbox')
        .every((c) => (c as HTMLInputElement).checked),
    ).toBe(true)
    await user.selectOptions(
      screen.getByLabelText('Federal category for the selected categories'),
      'state_specific',
    )
    await user.click(screen.getByRole('button', { name: 'Preview remap' }))
    const region = await screen.findByRole('region', { name: 'Check the remap before saving' })
    await within(region).findByText(/50 entries will move/)
    await user.click(within(region).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('region', { name: 'Check the remap before saving' })).toBeNull()
    expect(remaps).toEqual([])
    // The selection stays, so the admin can change the choice and preview again.
    expect(screen.getByText('5 selected')).toBeTruthy()
  })

  it('previews again when the data changed since the preview, and saves the new token', async () => {
    const { previews, remaps } = fakeApi({ staleFirst: true })
    const table = await open()
    await user.click(within(rowOf(table, 'SMI')).getByRole('checkbox', { name: 'Select SMI' }))
    await user.selectOptions(
      screen.getByLabelText('Federal category for the selected categories'),
      'sud',
    )
    await user.click(screen.getByRole('button', { name: 'Preview remap' }))
    const region = await screen.findByRole('region', { name: 'Check the remap before saving' })
    await within(region).findByText(/50 entries will move/)
    await user.click(within(region).getByRole('button', { name: 'Save remap' }))
    expect(
      await within(region).findByText(/The data changed after the preview was made/),
    ).toBeTruthy()
    await waitFor(() => {
      expect(previews).toHaveLength(2)
    })
    await waitFor(() => {
      expect(within(region).getByRole('button', { name: 'Save remap' })).toHaveProperty(
        'disabled',
        false,
      )
    })
    await user.click(within(region).getByRole('button', { name: 'Save remap' }))
    expect(await screen.findByText('Remapped 1 item in Louisiana.')).toBeTruthy()
    expect(remaps.map((r) => (r as { token: string }).token)).toEqual(['token-1', 'token-2'])
  })

  it('previews bulk chapter overrides, including back to the category mapping', async () => {
    const { previews } = fakeApi()
    await open()
    const chaptersTable = screen.getByRole('table', { name: 'ICD-10-CM chapters' })
    await user.click(within(chaptersTable).getByRole('checkbox', { name: /Select chapter 5/ }))
    await user.selectOptions(
      screen.getByLabelText('Override for the selected chapters'),
      'Use the category mapping',
    )
    await user.click(screen.getByRole('button', { name: 'Preview chapter overrides' }))
    await screen.findByRole('region', { name: 'Check the remap before saving' })
    expect(previews).toEqual([
      { categories: [], chapters: [{ chapter: 5, federalCategory: null }] },
    ])
  })
})

describe('/admin/categories field help', () => {
  const about = (name: string, description: RegExp) =>
    screen.getByRole('button', { name: `About ${name}`, description })

  it('explains the columns and the actions once each, not per row', async () => {
    fakeApi()
    const table = await open()

    expect(about('Federal category', /nothing more specific/)).toBeTruthy()
    expect(about('Entries', /draft entries/)).toBeTruthy()
    expect(about('Confirm all guesses', /move no published entry/)).toBeTruthy()
    expect(
      about('Re-run automatic suggestions', /never changes a suggestion that an admin confirmed/),
    ).toBeTruthy()
    expect(about('Remap several categories', /every selected row/)).toBeTruthy()
    expect(about('Override', /this chapter’s ICD-10-CM codes/)).toBeTruthy()
    expect(about('Code-system override', /every entry of this code system/)).toBeTruthy()
    // The precedence is explained once, in a disclosure.
    expect(screen.getByText('How a code gets its federal category')).toBeTruthy()
    expect(within(table).getAllByRole('button', { name: /^About / })).toHaveLength(2)
    // The selects keep their own names.
    expect(within(table).getByRole('combobox', { name: 'Federal category for SMI' })).toBeTruthy()
  })

  it('warns beside Save remap that public pages change at once', async () => {
    fakeApi()
    const table = await open()
    await user.selectOptions(within(table).getByLabelText('Federal category for SMI'), 'sud')
    await user.click(within(table).getByRole('button', { name: 'Preview change for SMI' }))
    const region = await screen.findByRole('region', { name: 'Check the remap before saving' })
    expect(
      within(region).getByRole('button', {
        name: 'Save remap',
        description: 'Saving applies exactly this preview. Public pages change at once.',
      }),
    ).toBeTruthy()
  })
})

describe('/admin/categories: suggestions by code', () => {
  const withSuggestions = {
    ...data,
    categories: data.categories.map((c) =>
      c.stateCategory === 'Cancer'
        ? {
            ...c,
            codeSuggested: {
              entries: 3,
              pending: 3,
              federal: ['serious_complex_medical'],
              referenceNames: ['Indiana'],
            },
          }
        : c,
    ),
  }

  function fakeSuggestions() {
    const api = fakeApi()
    const confirms: unknown[] = []
    const runs: unknown[] = []
    server.use(
      http.get('/api/admin/states/LA/categories', () => HttpResponse.json(withSuggestions)),
      http.post('/api/admin/states/LA/categories/suggestions/confirm', async ({ request }) => {
        confirms.push(await request.json())
        return HttpResponse.json({ ok: true, confirmed: 3 })
      }),
      http.post('/api/admin/states/LA/categories/suggestions/preview', () =>
        HttpResponse.json({
          token: 'run-1',
          reference: ['Indiana'],
          entries: 40,
          gain: 2,
          change: 1,
          lose: 0,
          unchanged: 30,
          keptReviewed: 3,
          byCategory: [{ federalCategory: 'serious_complex_medical', gain: 3, lose: 1 }],
          sample: [
            {
              code: 'C50.911',
              description: 'Breast cancer',
              before: [],
              after: ['serious_complex_medical'],
            },
          ],
        }),
      ),
      http.post('/api/admin/states/LA/categories/suggestions/run', async ({ request }) => {
        runs.push(await request.json())
        return HttpResponse.json({ ok: true })
      }),
    )
    return { ...api, confirms, runs }
  }

  it('says which entries follow a suggestion from another state’s list, and confirms them', async () => {
    const { confirms } = fakeSuggestions()
    const table = await open()
    const row = rowOf(table, 'Cancer')
    expect(row.textContent).toContain(
      '3 suggested from Indiana’s list: Serious or complex medical condition (3 not reviewed)',
    )
    await user.click(within(row).getByRole('button', { name: 'Confirm suggestions for Cancer' }))
    expect(await screen.findByText('Confirmed 3 suggestions for Cancer.')).toBeTruthy()
    expect(confirms).toEqual([{ items: [{ stateCategory: 'Cancer', stateSubcategory: '' }] }])
  })

  it('confirms pending suggestions with "Confirm all guesses"', async () => {
    const { confirms, saves } = fakeSuggestions()
    await open()
    await user.click(screen.getByRole('button', { name: 'Confirm all 3 guesses' }))
    await waitFor(() => {
      expect(saves).toHaveLength(1)
    })
    expect(confirms).toEqual([{ items: [{ stateCategory: 'Cancer', stateSubcategory: '' }] }])
  })

  it('previews a re-run of the automatic suggestions, then saves it with the token', async () => {
    const { runs } = fakeSuggestions()
    await open()
    await user.click(screen.getByRole('button', { name: 'Re-run automatic suggestions' }))
    const region = await screen.findByRole('region', {
      name: 'Check the automatic suggestions before saving',
    })
    const counts = await within(region).findByRole('table', { name: 'Entries' })
    expect(within(counts).getByRole('row', { name: 'Gain a suggestion 2' })).toBeTruthy()
    expect(within(counts).getByRole('row', { name: 'Kept (confirmed by an admin) 3' })).toBeTruthy()
    expect(within(region).getByRole('rowheader', { name: 'C50.911' })).toBeTruthy()
    expect(
      within(region).getByRole('button', {
        name: 'Save suggestions',
        description: 'Saving applies exactly this preview. Public pages change at once.',
      }),
    ).toBeTruthy()
    await user.click(within(region).getByRole('button', { name: 'Save suggestions' }))
    expect(await screen.findByText('Saved the automatic suggestions for Louisiana.')).toBeTruthy()
    expect(runs).toEqual([{ token: 'run-1' }])
  })

  it('says how to get a reference list when no published list names federal categories', async () => {
    fakeSuggestions()
    server.use(
      http.post('/api/admin/states/LA/categories/suggestions/preview', () =>
        HttpResponse.json({
          token: 'run-0',
          reference: [],
          entries: 0,
          gain: 0,
          change: 0,
          lose: 0,
          unchanged: 0,
          keptReviewed: 0,
          byCategory: [],
          sample: [],
        }),
      ),
    )
    await open()
    await user.click(screen.getByRole('button', { name: 'Re-run automatic suggestions' }))
    const region = await screen.findByRole('region', {
      name: 'Check the automatic suggestions before saving',
    })
    expect(
      await within(region).findByText(
        /No published list assigns federal categories to its codes yet/,
      ),
    ).toBeTruthy()
    expect(
      within(region).getByRole('link', { name: 'Read how to add one in the Guide.' }),
    ).toHaveProperty('pathname', '/admin/guide')
  })
})
