import {
  formatCount,
  NO_EXPANSION_MARKER,
  noExpansionNoList,
  publicStateDetailResponseSchema,
  type PublicStateSummary,
  publicStatesResponseSchema,
  stateStatusText,
} from '@mfcd/shared'
import { useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'

import { getJson } from './api'

/** `GET /api/public/states`, shared by every page that shows the state list. */
export function usePublicStates() {
  return useQuery({
    queryKey: ['public', 'states'],
    queryFn: () => getJson('/api/public/states', publicStatesResponseSchema),
    staleTime: 5 * 60 * 1000,
  })
}

/** `GET /api/public/states/:slug`: one state's page. Waits while the slug is empty. */
export function usePublicState(slug: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: ['public', 'state', slug],
    enabled: computed(() => toValue(slug) !== ''),
    queryFn: () =>
      getJson(
        `/api/public/states/${encodeURIComponent(toValue(slug))}`,
        publicStateDetailResponseSchema,
      ),
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * The accessible name of a state on the map: name, status and entry count, and whether it has
 * not adopted Medicaid expansion or has a partial one (in words, not only the hatch: WCAG 1.4.1).
 * Said once: a state without expansion and without a list reads "Texas: No Medicaid expansion".
 */
export function stateLinkLabel(
  state: Pick<PublicStateSummary, 'name' | 'status' | 'published' | 'medicaidExpansion'>,
) {
  if (noExpansionNoList(state)) return `${state.name}: ${NO_EXPANSION_MARKER}`
  const status = stateStatusText(state).toLowerCase()
  const parts = [
    state.published ? `${status}, ${formatCount(state.published.totalEntries)} entries` : status,
  ]
  if (state.medicaidExpansion === 'none') parts.push('has not adopted Medicaid expansion')
  if (state.medicaidExpansion === 'partial') parts.push('partial Medicaid expansion')
  return `${state.name}: ${parts.join(', ')}`
}
