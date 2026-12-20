<script setup lang="ts">
import { expansionMarkerText, expansionNote, type MedicaidExpansion } from '@mfcd/shared'
import { computed } from 'vue'

import AppTooltip from '../ui/AppTooltip.vue'

// A small labelled marker beside a state's name when the state has not adopted Medicaid
// expansion, or has a partial one through a waiver (project lead, 2026-12-19;
// packages/shared/src/expansion.ts). Nothing for a full-expansion state. Its tooltip, opened by hover, focus or a tap, says what that means; the
// same words describe the button, so a screen reader hears them on focus. Out of the Tab order
// when `focusable` is false: a table that repeats it on every row keeps one stop per state.

const props = defineProps<{
  medicaidExpansion: MedicaidExpansion
  /** The state has a published list on this site: a published list wins. */
  hasList: boolean
  focusable?: boolean
}>()

const marker = computed(() => expansionMarkerText(props.medicaidExpansion))
const note = computed(() =>
  expansionNote({ medicaidExpansion: props.medicaidExpansion, hasList: props.hasList }),
)
</script>

<template>
  <AppTooltip
    v-if="note && marker"
    :text="note"
    toggleable
    :tabindex="focusable === false ? -1 : undefined"
    class="ml-2 inline-block cursor-help rounded border border-border px-1.5 py-0.5 align-middle text-xs font-medium whitespace-nowrap text-muted-foreground"
    >{{ marker }}</AppTooltip
  >
</template>
