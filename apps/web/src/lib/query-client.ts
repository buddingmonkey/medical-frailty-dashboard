import { QueryClient } from '@tanstack/vue-query'

import { ApiError } from './api'

// Reads that found the database busy (`retryable`, admin routes only: D1 "overloaded" while a
// large publish's recompute ran, production 2026-12-19) are tried again up to 3 times, waiting
// 2, 4 and 8 s, so D1's 10-second load window can pass. Any other failure is tried once more,
// as before. Writes are never sent again by the query layer: a publish or a save must not be
// repeated (pages that resend safe, resumable calls do it themselves: lib/coverage-rebuild.ts).

const isBusy = (error: unknown) => error instanceof ApiError && error.retryable

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  return failureCount < (isBusy(error) ? 3 : 1)
}

export function queryRetryDelay(attempt: number, error: unknown): number {
  return isBusy(error) ? 2000 * 2 ** attempt : Math.min(1000 * 2 ** attempt, 30_000)
}

// State code lists change a few times a year, so cached data stays fresh for 5 minutes.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: shouldRetryQuery,
      retryDelay: queryRetryDelay,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: false },
  },
})
