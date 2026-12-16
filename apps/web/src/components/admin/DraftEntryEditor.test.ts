// The draft editor on /admin/drafts/:id (docs/ingestion.md, "Correcting a published list"):
// filters from the facets, a preview before each bulk change, and one-row edits.
import { screen, within } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'

import { server } from '../../test/msw-server'
import { renderRoute } from '../../test/render-route'

import '../../test/ui-sdk-stubs'

interface Row {
  id: number
  sourcePart: string
  sourceLocator: string
  codeSystem: string
  rawCode: string
  descriptionPublished: string | null
  stateCategory: string
  stateSubcategory: string
  qualification: string
  qualificationBasis: string
  qualificationValue: string
}

const row = (
  id: number,
  sourcePart: string,
  rawCode: string,
  qualificationValue: string,
  qualification: string,
  codeSystem = 'icd10cm',
): Row => ({
  id,
  sourcePart,
  sourceLocator: `${sourcePart} row ${String(id + 1)}`,
  codeSystem,
  rawCode,
  descriptionPublished: `Description of ${rawCode}`,
  stateCategory: 'Medically frail',
  stateSubcategory: '',
  qualification,
  qualificationBasis: 'published',
  qualificationValue,
})

const detail = {
  id: 7,
  stateId: 'NH',
  versionNo: 4,
  status: 'draft',
  label: null,
  createdBy: 'admin@example.org',
  createdAt: '2026-12-03T14:00:00.000Z',
  rowCount: 4,
  parts: [],
}

const zero = {
  added: 0,
  removed: 0,
  descriptionChanged: 0,
  categoryChanged: 0,
  qualificationChanged: 0,
}
const checks = {
  report: {
    checks: [],
    canPublish: true,
    diff: { totals: zero, bySystem: { icd10cm: zero }, changes: [] },
  },
  token: 'b'.repeat(64),
  ranAt: '2026-12-03T14:05:00.000Z',
  hasPublished: true,
}

type Filter = Record<string, string | undefined>
const FILTER_KEYS = [
  'part',
  'stateCategory',
  'stateSubcategory',
  'codeSystem',
  'qualification',
  'qualificationValue',
] as const
const fieldOf: Record<(typeof FILTER_KEYS)[number], keyof Row> = {
  part: 'sourcePart',
  stateCategory: 'stateCategory',
  stateSubcategory: 'stateSubcategory',
  codeSystem: 'codeSystem',
  qualification: 'qualification',
  qualificationValue: 'qualificationValue',
}

function matches(r: Row, f: Filter, omit: string[] = []): boolean {
  for (const key of FILTER_KEYS) {
    const want = f[key]
    if (want !== undefined && !omit.includes(key) && r[fieldOf[key]] !== want) return false
  }
  const q = f['q']?.toLowerCase()
  return !q || r.rawCode.toLowerCase().includes(q)
}

function facet(rows: Row[], f: Filter, key: (typeof FILTER_KEYS)[number]) {
  const counts = new Map<string, number>()
  for (const r of rows.filter((r) => matches(r, f, [key]))) {
    const value = String(r[fieldOf[key]])
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts].sort().map(([value, count]) => ({ value, count }))
}

function fakeApi() {
  const rows = [
    row(1, 'DX Codes', 'F20.0', 'Y', 'standalone'),
    row(2, 'DX Codes', 'F31.0', 'N', 'needs_support'),
    row(3, 'DX Codes', 'F32.9', 'Y', 'standalone'),
    row(4, 'DRG Codes', '101', '', 'standalone', 'drg'),
  ]
  const calls = { checks: 0, bulk: [] as unknown[], patch: [] as unknown[], drops: [] as number[] }
  server.use(
    http.get('/api/admin/whoami', () => HttpResponse.json({ email: 'admin@example.org' })),
    http.get('/api/admin/watch', () => HttpResponse.json({ items: [] })),
    http.get('/api/admin/states', () =>
      HttpResponse.json({ items: [{ id: 'NH', name: 'New Hampshire', status: 'published' }] }),
    ),
    http.get('/api/admin/drafts/7', () => HttpResponse.json({ ...detail, rowCount: rows.length })),
    http.get('/api/admin/drafts/7/checks', () => {
      calls.checks++
      return HttpResponse.json(checks)
    }),
    http.get('/api/admin/drafts/7/entries', ({ request }) => {
      const f = Object.fromEntries(new URL(request.url).searchParams) as Filter
      const shown = rows.filter((r) => matches(r, f))
      return HttpResponse.json({
        items: shown.map((r) => ({
          ...r,
          sourceDocumentId: 11,
          codeNorm: r.rawCode.replace('.', ''),
          matchKind: 'exact',
          rangeEndNorm: null,
          includesChildren: null,
          tier: null,
        })),
        total: shown.length,
        page: 1,
        pageSize: 50,
        facets: {
          part: facet(rows, f, 'part'),
          category: [{ category: 'Medically frail', subcategory: '', count: shown.length }],
          codeSystem: facet(rows, f, 'codeSystem'),
          qualification: facet(rows, f, 'qualification'),
          qualificationValue: facet(rows, f, 'qualificationValue'),
        },
      })
    }),
    http.post('/api/admin/drafts/7/entries/bulk', async ({ request }) => {
      const body = (await request.json()) as {
        filter: Filter
        set?: Partial<Row>
        drop?: true
        preview?: boolean
      }
      calls.bulk.push(body)
      const hit = rows.filter((r) => matches(r, body.filter))
      const changed = hit.filter(
        (r) =>
          body.drop ?? Object.entries(body.set ?? {}).some(([k, v]) => r[k as keyof Row] !== v),
      )
      if (!body.preview) for (const r of changed) Object.assign(r, body.set)
      return HttpResponse.json({
        preview: body.preview ?? false,
        matched: hit.length,
        changed: changed.length,
        misfits: 0,
        misfitSamples: [],
      })
    }),
    http.patch('/api/admin/drafts/7/entries/:entryId', async ({ request, params }) => {
      const body = (await request.json()) as Partial<Row>
      calls.patch.push(body)
      const target = rows.find((r) => r.id === Number(params['entryId']))
      if (!target) return HttpResponse.json({ error: 'Not found' }, { status: 404 })
      Object.assign(target, body)
      return HttpResponse.json({
        item: {
          ...target,
          sourceDocumentId: 11,
          codeNorm: target.rawCode.replace('.', ''),
          matchKind: 'exact',
          rangeEndNorm: null,
          includesChildren: null,
          tier: null,
        },
      })
    }),
    http.post('/api/admin/drafts/7/entries/:entryId/drop', ({ params }) => {
      calls.drops.push(Number(params['entryId']))
      const at = rows.findIndex((r) => r.id === Number(params['entryId']))
      rows.splice(at, 1)
      return HttpResponse.json({ ok: true })
    }),
  )
  return calls
}

let user: ReturnType<typeof userEvent.setup>

async function openEditor() {
  await renderRoute('/admin/drafts/7')
  const section = await screen.findByRole('region', { name: 'Edit entries' })
  await within(section).findByRole('table', { name: 'Entries of this draft' })
  return section
}

const bodyRows = (section: HTMLElement) =>
  within(within(section).getByRole('table', { name: 'Entries of this draft' }))
    .getAllByRole('row')
    .slice(1)

describe('draft editor', () => {
  beforeEach(() => {
    user = userEvent.setup()
  })

  it('lists the entries with their source value and filters them from the facets', async () => {
    fakeApi()
    const section = await openEditor()
    expect(within(section).getByText('4 rows match.')).toBeTruthy()
    const [first] = bodyRows(section)
    expect(first?.textContent).toContain('F20.0')
    expect(first?.textContent).toContain('ICD-10-CM')
    expect(first?.textContent).toContain('Enough by itself')
    expect(first?.textContent).toContain('DX Codes row 2')

    await user.selectOptions(within(section).getByLabelText('Sheet'), 'DX Codes (3)')
    await within(section).findByText('3 rows match.')
    const source = within(section).getByLabelText('Source value')
    expect(
      within(source)
        .getAllByRole('option')
        .map((o) => o.textContent.trim()),
    ).toEqual(['All values', 'N (1)', 'Y (2)'])
    await user.selectOptions(source, 'Y (2)')
    await within(section).findByText('2 rows match.')
    expect(bodyRows(section).map((r) => within(r).getAllByRole('cell')[0]?.textContent)).toEqual([
      expect.stringContaining('F20.0'),
      expect.stringContaining('F32.9'),
    ])

    await user.type(within(section).getByLabelText('Search'), 'F32')
    await within(section).findByText('1 row matches.')
  })

  it('previews a bulk change, applies it on the second click, then runs the checks again', async () => {
    const calls = fakeApi()
    const section = await openEditor()
    await user.selectOptions(within(section).getByLabelText('Sheet'), 'DX Codes (3)')
    await within(section).findByText('3 rows match.')
    await user.selectOptions(within(section).getByLabelText('Source value'), 'Y (2)')
    await within(section).findByText('2 rows match.')

    const bulk = within(section).getByRole('group', { name: 'Change the rows shown' })
    await user.selectOptions(within(bulk).getByLabelText('Change'), 'Qualification')
    await user.selectOptions(
      within(bulk).getByLabelText('New value'),
      'Needs another code or documentation',
    )
    await user.click(within(bulk).getByRole('button', { name: 'Preview the change' }))
    expect(await within(bulk).findByText('2 rows will change.')).toBeTruthy()
    expect(calls.bulk).toEqual([
      {
        filter: { part: 'DX Codes', qualificationValue: 'Y' },
        set: { qualification: 'needs_support' },
        preview: true,
      },
    ])
    const checksBefore = calls.checks

    await user.click(within(bulk).getByRole('button', { name: 'Apply to 2 rows' }))
    expect(await within(section).findByText('2 rows changed.')).toBeTruthy()
    expect(calls.bulk[1]).toEqual({
      filter: { part: 'DX Codes', qualificationValue: 'Y' },
      set: { qualification: 'needs_support' },
      preview: false,
    })
    await expect.poll(() => calls.checks).toBeGreaterThan(checksBefore)
    await expect
      .poll(() => bodyRows(section)[0]?.textContent)
      .toContain('Needs another code or documentation')
  })

  it('changes the tier of the rows shown (UT “Cardiology 2”)', async () => {
    const calls = fakeApi()
    const section = await openEditor()
    const bulk = within(section).getByRole('group', { name: 'Change the rows shown' })
    await user.selectOptions(within(bulk).getByLabelText('Change'), 'Tier')
    const previewButton = within(bulk).getByRole('button', { name: 'Preview the change' })
    expect((previewButton as HTMLButtonElement).disabled).toBe(true)
    await user.type(within(bulk).getByLabelText('New tier'), ' Tier 2 ')
    await user.click(within(bulk).getByRole('button', { name: 'Preview the change' }))
    expect(await within(bulk).findByText('4 rows will change.')).toBeTruthy()
    await user.click(within(bulk).getByRole('button', { name: 'Apply to 4 rows' }))
    expect(await within(section).findByText('4 rows changed.')).toBeTruthy()
    expect(calls.bulk).toEqual([
      { filter: {}, set: { tier: 'Tier 2' }, preview: true },
      { filter: {}, set: { tier: 'Tier 2' }, preview: false },
    ])
  })

  it('starts a new preview when the filter or the change moves', async () => {
    fakeApi()
    const section = await openEditor()
    const bulk = within(section).getByRole('group', { name: 'Change the rows shown' })
    await user.selectOptions(within(bulk).getByLabelText('Change'), 'Drop the rows')
    await user.click(within(bulk).getByRole('button', { name: 'Preview the change' }))
    expect(await within(bulk).findByText('4 rows will be dropped.')).toBeTruthy()
    await user.selectOptions(within(section).getByLabelText('Sheet'), 'DRG Codes (1)')
    await within(section).findByText('1 row matches.')
    expect(within(bulk).queryByText('4 rows will be dropped.')).toBeNull()
    expect(within(bulk).getByRole('button', { name: 'Preview the change' })).toBeTruthy()
  })

  it('edits one row and drops another after a second click', async () => {
    const calls = fakeApi()
    const section = await openEditor()
    await user.click(within(section).getByRole('button', { name: 'Edit row DX Codes row 2' }))
    const form = within(section).getByRole('group', { name: 'Edit row DX Codes row 2' })
    await user.clear(within(form).getByLabelText('Code'))
    await user.type(within(form).getByLabelText('Code'), 'F20.1')
    await user.selectOptions(
      within(form).getByLabelText('Qualification'),
      'Needs another code or documentation',
    )
    await user.click(within(form).getByRole('button', { name: 'Save' }))
    await expect
      .poll(() => calls.patch)
      .toEqual([{ rawCode: 'F20.1', qualification: 'needs_support' }])
    await expect.poll(() => bodyRows(section)[0]?.textContent).toContain('F20.1')

    await user.click(within(section).getByRole('button', { name: 'Drop row DRG Codes row 5' }))
    expect(calls.drops).toEqual([])
    await user.click(within(section).getByRole('button', { name: 'Yes, drop row DRG Codes row 5' }))
    await expect.poll(() => calls.drops).toEqual([4])
    await within(section).findByText('3 rows match.')
  })

  it('explains the bulk change and the source value in tooltips', async () => {
    fakeApi()
    const section = await openEditor()
    expect(
      within(section).getByRole('button', {
        name: 'About Change the rows shown',
        description: /every row that matches/,
      }),
    ).toBeTruthy()
    expect(
      within(section).getByRole('button', {
        name: 'About Source value',
        description: /column/,
      }),
    ).toBeTruthy()
  })

  it('is not shown for a version that is no longer a draft', async () => {
    fakeApi()
    server.use(
      http.get('/api/admin/drafts/7', () => HttpResponse.json({ ...detail, status: 'published' })),
    )
    await renderRoute('/admin/drafts/7')
    await screen.findByRole('status', { name: 'Version status' })
    expect(screen.queryByRole('region', { name: 'Edit entries' })).toBeNull()
  })
})
