import { describe, expect, it } from 'vitest'

import { ApiError } from './api'
import { queryClient, queryRetryDelay, shouldRetryQuery } from './query-client'

// Reads (queries) that found the database busy are tried again a few times, with longer waits;
// other failures once, as before. Writes (mutations) are never sent again by the query layer:
// a publish must never be repeated.
const busy = new ApiError(500, 'The database was busy…', true)

describe('query retries', () => {
  it('retries a busy answer three times, any other failure once', () => {
    expect([0, 1, 2, 3].map((n) => shouldRetryQuery(n, busy))).toEqual([true, true, true, false])
    for (const error of [new ApiError(500, 'Something went wrong'), new Error('offline')]) {
      expect([0, 1].map((n) => shouldRetryQuery(n, error))).toEqual([true, false])
    }
  })

  it('waits longer before each retry of a busy answer', () => {
    expect([0, 1, 2].map((n) => queryRetryDelay(n, busy))).toEqual([2000, 4000, 8000])
    expect(queryRetryDelay(0, new Error('offline'))).toBe(1000)
  })

  it('never retries a write', () => {
    const defaults = queryClient.getDefaultOptions()
    expect(defaults.mutations?.retry).toBe(false)
    expect(defaults.queries?.retry).toBe(shouldRetryQuery)
  })
})
