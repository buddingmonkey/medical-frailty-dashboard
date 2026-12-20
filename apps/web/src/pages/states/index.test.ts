import { screen, within } from '@testing-library/vue'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { server } from '../../test/msw-server'
import { renderRoute } from '../../test/render-route'

// /states: every state and DC, the target of "States" in the main navigation.

describe('all states page', () => {
  it('lists every state with a link to its page', async () => {
    server.use(
      http.get('/api/public/states', () =>
        HttpResponse.json({
          dataVersion: 1,
          items: [
            {
              id: 'AL',
              slug: 'al',
              name: 'Alabama',
              fips: '01',
              status: 'none',
              medicaidExpansion: 'none',
              published: null,
            },
            {
              id: 'MT',
              slug: 'mt',
              name: 'Montana',
              fips: '30',
              status: 'announced',
              medicaidExpansion: 'full',
              published: null,
            },
          ],
        }),
      ),
    )
    await renderRoute('/states')

    expect(await screen.findByRole('heading', { level: 1, name: 'All states' })).toBeTruthy()
    expect(
      (await screen.findByText(/0 of the 50 states and DC have a list/)).textContent,
    ).toContain('1 state has not adopted Medicaid expansion.')
    const table = screen.getByRole('table', { name: 'State medical frailty code lists' })
    expect(within(table).getByRole('link', { name: 'Montana' }).getAttribute('href')).toBe(
      '/states/mt',
    )
    // Alabama has no list: its status says it once, with no marker beside the name.
    expect(within(table).queryByRole('button', { name: 'No Medicaid expansion' })).toBeNull()
    expect(within(table).getByRole('row', { name: /^Alabama/ }).textContent).toContain(
      'No Medicaid expansion',
    )
    expect(document.title).toBe('All states | Medical Frailty Coding Dashboard')
  })
})
