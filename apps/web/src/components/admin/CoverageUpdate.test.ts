import type { CoveragePending } from '@mfcd/shared'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { render, screen } from '@testing-library/vue'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import '../../test/ui-sdk-stubs'
import { server } from '../../test/msw-server'
import CoverageUpdate from './CoverageUpdate.vue'

// After a save whose coverage recompute failed: with `pending` (the database was busy) the page
// updates coverage for that state itself; otherwise, and when that fails too, the warning shows.
const warning =
  'Saved. Coverage could not be updated; press Rebuild coverage on Admin → Unified categories. If that fails too, report it with reference ab12cd34.'
const busy =
  'The database was busy, or the connection to it dropped. Earlier steps are saved, and running the unfinished one again is safe. Wait a minute and try again; if it keeps failing, report it with reference ab12cd34.'
const totals = { categories: 19, universeCodes: 12_034, placements: 812, similarPairs: 6 }
const answer = (step: 'placements' | 'suggestions' | 'similarity', done: boolean) => ({
  ...totals,
  done,
  next: done ? null : { step, after: 'MT' },
  progress: { step, completed: 1, total: 1 },
  ms: 400,
})

function setup(pending?: CoveragePending) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(CoverageUpdate, {
    props: { warning, ...(pending ? { pending } : {}) },
    global: { plugins: [[VueQueryPlugin, { queryClient }]] },
  })
}

describe('CoverageUpdate', () => {
  // The component waits before its first call and between calls; fake timers skip the waits.
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

  it('shows the warning alone when nothing is pending', () => {
    setup()
    expect(screen.getByRole('alert').textContent).toBe(warning)
  })

  it('waits, then updates the state’s coverage in paced calls, and says when it is done', async () => {
    const bodies: unknown[] = []
    server.use(
      http.post('/api/admin/coverage/rebuild', async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json(
          [answer('placements', false), answer('suggestions', false), answer('similarity', true)][
            bodies.length - 1
          ],
        )
      }),
    )
    const pending = { stateId: 'MT', suggest: { carryFrom: 3 } }
    setup(pending)
    expect(screen.getByRole('status').textContent).toContain('Updating coverage…')
    expect(screen.getByRole('button', { name: 'About updating coverage' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    await wait(9000)
    expect(bodies).toEqual([])
    await wait(1000)
    await vi.waitUntil(() => bodies.length === 1)
    await wait(1500)
    await vi.waitUntil(() => bodies.length === 2)
    await wait(1500)
    expect((await screen.findByText('Coverage is up to date.')).getAttribute('role')).toBe('status')
    expect(bodies).toEqual([
      { scope: pending },
      { scope: pending, cursor: { step: 'placements', after: 'MT' } },
      { scope: pending, cursor: { step: 'suggestions', after: 'MT' } },
    ])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('retries while the database is busy, then shows the warning once the retries run out', async () => {
    let calls = 0
    server.use(
      http.post('/api/admin/coverage/rebuild', () => {
        calls += 1
        return HttpResponse.json({ error: busy, retryable: true }, { status: 500 })
      }),
    )
    setup({ stateId: 'MT' })
    await wait(10_000 + 5000 + 10_000)
    expect(screen.queryByRole('alert')).toBeNull()
    await wait(20_000)
    expect((await screen.findByRole('alert')).textContent).toBe(warning)
    // The first call and its 3 retries.
    expect(calls).toBe(4)
  })

  it('shows the warning at once when the update fails for another reason', async () => {
    let calls = 0
    server.use(
      http.post('/api/admin/coverage/rebuild', () => {
        calls += 1
        return HttpResponse.json({ error: 'Internal error' }, { status: 500 })
      }),
    )
    setup({ stateId: 'MT' })
    await wait(10_000)
    expect((await screen.findByRole('alert')).textContent).toBe(warning)
    expect(calls).toBe(1)
  })
})
