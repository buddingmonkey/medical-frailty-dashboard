<script setup lang="ts">
import {
  type CodeSystem,
  codeSystemLabels,
  ENTRY_DEFINITION,
  type FederalCategory,
  FEDERAL_OVERLAP_NOTE,
  federalCategoryInfo,
  federalCountsOverlap,
  type PublicStateSummary,
  formatCount,
  formatDay,
  MAPPINGS_NOT_REVIEWED_NOTE,
  SOURCE_DATE_HEADING,
  expansionNote,
  noExpansionNoList,
  stateStatusText,
} from '@mfcd/shared'
import { computed, useId } from 'vue'
import { RouterLink } from 'vue-router'

import InfoTip from '../ui/InfoTip.vue'

// The hover/focus card next to the map: one state's counts by code system and federal category.
// What an entry is sits in a tooltip on "entries"; a * on the federal heading points to the
// not-reviewed footnote (copy review, 2026-11-17).

const props = defineProps<{ state: PublicStateSummary }>()

const headingId = useId()
const note = computed(() =>
  expansionNote({
    medicaidExpansion: props.state.medicaidExpansion,
    hasList: props.state.published !== null,
  }),
)

const bySystem = computed(() => {
  const p = props.state.published
  if (!p) return []
  return (Object.entries(p.bySystem) as [CodeSystem, number][])
    .filter(([, n]) => n > 0)
    .map(([system, n]) => ({ label: codeSystemLabels[system], n }))
})

const byCategory = computed(() => {
  const p = props.state.published
  if (!p) return []
  return (Object.entries(p.byFederalCategory) as [FederalCategory, number][])
    .filter(([, n]) => n > 0)
    .map(([category, n]) => ({ label: federalCategoryInfo[category].label, n }))
})
</script>

<template>
  <section
    :aria-labelledby="headingId"
    aria-live="polite"
    class="space-y-3 rounded-lg border border-border bg-surface p-4"
  >
    <h2 :id="headingId" class="font-display text-2xl font-medium text-heading">
      {{ state.name }}
    </h2>
    <p v-if="!noExpansionNoList(state)" class="text-sm text-muted-foreground">
      {{ stateStatusText(state) }}
    </p>
    <p v-if="note" class="text-sm">{{ note }}</p>

    <template v-if="state.published">
      <p class="text-lg">
        <span class="font-semibold tabular-nums">{{
          formatCount(state.published.totalEntries)
        }}</span>
        entries<InfoTip label="entries" :text="ENTRY_DEFINITION" />
      </p>
      <p v-if="state.published.sourceDate" class="text-sm">
        {{ SOURCE_DATE_HEADING }}: {{ formatDay(state.published.sourceDate) }}
      </p>

      <div>
        <h3 class="text-sm font-semibold text-heading">By code system</h3>
        <dl class="mt-1 space-y-0.5 text-sm">
          <div v-for="row in bySystem" :key="row.label" class="flex justify-between gap-4">
            <dt>{{ row.label }}</dt>
            <dd class="tabular-nums">{{ formatCount(row.n) }}</dd>
          </div>
        </dl>
      </div>

      <div>
        <h3 class="text-sm font-semibold text-heading">
          By federal category<span v-if="!state.published.mappingsConfirmed" aria-hidden="true"
            >*</span
          >
        </h3>
        <dl class="mt-1 space-y-0.5 text-sm">
          <div v-for="row in byCategory" :key="row.label" class="flex justify-between gap-4">
            <dt>{{ row.label }}</dt>
            <dd class="tabular-nums">{{ formatCount(row.n) }}</dd>
          </div>
        </dl>
        <p v-if="federalCountsOverlap(state.published)" class="mt-2 text-sm text-muted-foreground">
          {{ FEDERAL_OVERLAP_NOTE }}
        </p>
        <p v-if="!state.published.mappingsConfirmed" class="mt-2 text-sm text-muted-foreground">
          {{ MAPPINGS_NOT_REVIEWED_NOTE }}
        </p>
      </div>
    </template>

    <RouterLink :to="`/states/${state.slug}`" class="inline-block font-semibold text-link">
      {{ state.published ? `See ${state.name}’s list` : `About ${state.name}` }}
    </RouterLink>
  </section>
</template>
