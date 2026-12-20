import { screen, within } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { server } from '../../test/msw-server'
import { renderRoute } from '../../test/render-route'

const version = (id: number, versionNo: number, status: string) => ({
  id,
  versionNo,
  status,
  rowCount: 300 + versionNo,
  createdBy: 'admin@example.org',
  createdAt: '2026-11-01T15:00:00.000Z',
  publishedBy: status === 'draft' ? null : 'admin@example.org',
  publishedAt: status === 'draft' ? null : '2026-11-01T16:00:00.000Z',
})

function fakeApi() {
  const rollbacks: unknown[] = []
  let expansion = 'full'
  let items = [version(9, 3, 'draft'), version(8, 2, 'published'), version(5, 1, 'superseded')]
  server.use(
    http.get('/api/admin/whoami', () => HttpResponse.json({ email: 'admin@example.org' })),
    http.get('/api/admin/watch', () => HttpResponse.json({ items: [] })),
    http.get('/api/admin/states', () =>
      HttpResponse.json({ items: [{ id: 'MT', name: 'Montana', status: 'published' }] }),
    ),
    http.get('/api/admin/states/MT/versions', () => HttpResponse.json({ items })),
    http.get('/api/admin/states/MT/medicaid-expansion', () =>
      HttpResponse.json({ stateId: 'MT', medicaidExpansion: expansion }),
    ),
    http.put('/api/admin/states/MT/medicaid-expansion', async ({ request }) => {
      const body = (await request.json()) as { medicaidExpansion: string }
      rollbacks.push({ expansion: body.medicaidExpansion })
      expansion = body.medicaidExpansion
      return HttpResponse.json({ stateId: 'MT', medicaidExpansion: expansion })
    }),
    http.post('/api/admin/states/MT/rollback', async ({ request }) => {
      rollbacks.push(await request.json())
      items = [version(9, 3, 'draft'), version(8, 2, 'superseded'), version(5, 1, 'published')]
      return HttpResponse.json({ ok: true })
    }),
  )
  return rollbacks
}

describe('/admin/versions', () => {
  it('lists a state’s versions and restores an earlier one after a second click', async () => {
    const rollbacks = fakeApi()
    const user = userEvent.setup()
    await renderRoute('/admin/versions')
    await screen.findByRole('option', { name: 'Montana' })
    await user.selectOptions(screen.getByLabelText('State'), 'MT')

    const table = await screen.findByRole('table', { name: 'Versions of Montana' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell')[0]?.textContent.trim())).toEqual([
      'Draft',
      'Public now',
      'Earlier',
    ])
    const [draftRow] = rows
    if (!draftRow) throw new Error('no rows')
    expect(within(draftRow).getByRole('link', { name: 'Open draft v3' })).toBeTruthy()

    expect(
      within(table).getByRole('button', { name: 'About Restore', description: /public now/ }),
    ).toBeTruthy()
    await user.click(within(table).getByRole('button', { name: 'Restore v1' }))
    expect(rollbacks).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Yes, make v1 public again' }))
    expect(await screen.findByText(/v1 is public again/)).toBeTruthy()
    expect(rollbacks).toEqual([{ versionId: 5 }])
    expect(screen.getByRole('link', { name: 'Versions' }).getAttribute('aria-current')).toBe('page')
  })

  it('sets the state’s Medicaid expansion, full, partial or none, after Save', async () => {
    const sent = fakeApi()
    const user = userEvent.setup()
    await renderRoute('/admin/versions')
    await screen.findByRole('option', { name: 'Montana' })
    await user.selectOptions(screen.getByLabelText('State'), 'MT')

    const group = await screen.findByRole('radiogroup', { name: 'Montana: Medicaid expansion' })
    const radio = (name: string) => within(group).getByRole<HTMLInputElement>('radio', { name })
    expect(radio('Full expansion').checked).toBe(true)
    expect(radio('Partial expansion (waiver)').checked).toBe(false)
    expect(radio('No expansion').checked).toBe(false)
    expect(screen.getByRole('button', { name: 'About Medicaid expansion' })).toBeTruthy()
    const save = screen.getByRole('button', { name: 'Save Medicaid expansion' })
    expect((save as HTMLButtonElement).disabled).toBe(true)

    await user.click(radio('Partial expansion (waiver)'))
    expect((save as HTMLButtonElement).disabled).toBe(false)
    await user.click(save)
    expect(
      await screen.findByText('Saved: Montana has a partial Medicaid expansion through a waiver.'),
    ).toBeTruthy()

    await user.click(radio('No expansion'))
    await user.click(save)
    expect(
      await screen.findByText('Saved: Montana has not adopted Medicaid expansion.'),
    ).toBeTruthy()
    expect(sent).toEqual([{ expansion: 'partial' }, { expansion: 'none' }])
  })

  it('updates coverage itself when the rollback found the database busy', async () => {
    const rollbacks = fakeApi()
    const warning =
      'Saved. Coverage could not be updated; press Rebuild coverage on Admin → Unified categories. If that fails too, report it with reference ab12cd34.'
    server.use(
      http.post('/api/admin/states/MT/rollback', async ({ request }) => {
        rollbacks.push(await request.json())
        return HttpResponse.json({ ok: true, warning, coveragePending: { stateId: 'MT' } })
      }),
    )
    const user = userEvent.setup()
    await renderRoute('/admin/versions')
    await screen.findByRole('option', { name: 'Montana' })
    await user.selectOptions(screen.getByLabelText('State'), 'MT')
    await user.click(await screen.findByRole('button', { name: 'Restore v1' }))
    await user.click(screen.getByRole('button', { name: 'Yes, make v1 public again' }))
    expect(await screen.findByText(/Updating coverage…/)).toBeTruthy()
    // The warning waits until the update itself fails (src/components/admin/CoverageUpdate.vue).
    expect(screen.queryByText(warning)).toBeNull()
    expect(rollbacks).toEqual([{ versionId: 5 }])
  })

  it('shows the warning when the rollback’s coverage recompute failed otherwise', async () => {
    fakeApi()
    const warning =
      'Saved. Coverage could not be updated; press Rebuild coverage on Admin → Unified categories. If that fails too, report it with reference ab12cd34.'
    server.use(
      http.post('/api/admin/states/MT/rollback', () => HttpResponse.json({ ok: true, warning })),
    )
    const user = userEvent.setup()
    await renderRoute('/admin/versions')
    await screen.findByRole('option', { name: 'Montana' })
    await user.selectOptions(screen.getByLabelText('State'), 'MT')
    await user.click(await screen.findByRole('button', { name: 'Restore v1' }))
    await user.click(screen.getByRole('button', { name: 'Yes, make v1 public again' }))
    expect((await screen.findByRole('alert')).textContent).toBe(warning)
  })

  it('copies the public version into a new draft and opens it', async () => {
    fakeApi()
    const copies: unknown[] = []
    server.use(
      http.post('/api/admin/drafts', async ({ request }) => {
        copies.push(await request.json())
        return HttpResponse.json(
          { item: { ...version(12, 4, 'draft'), stateId: 'MT', label: null } },
          { status: 201 },
        )
      }),
    )
    const user = userEvent.setup()
    const { router } = await renderRoute('/admin/versions')
    await screen.findByRole('option', { name: 'Montana' })
    await user.selectOptions(screen.getByLabelText('State'), 'MT')
    const table = await screen.findByRole('table', { name: 'Versions of Montana' })
    expect(
      within(table).getByRole('button', {
        name: 'About Copy to a new draft',
        description: /public list does not change/,
      }),
    ).toBeTruthy()
    // The earlier version can be copied too; a draft cannot.
    expect(within(table).getByRole('button', { name: 'Copy v1 to a new draft' })).toBeTruthy()
    expect(within(table).queryByRole('button', { name: 'Copy v3 to a new draft' })).toBeNull()

    await user.click(within(table).getByRole('button', { name: 'Copy v2 to a new draft' }))
    await expect.poll(() => router.currentRoute.value.path).toBe('/admin/drafts/12')
    expect(copies).toEqual([{ stateId: 'MT', fromVersionId: 8 }])
  })
})
