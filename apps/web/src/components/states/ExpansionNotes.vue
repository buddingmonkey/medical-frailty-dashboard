<script setup lang="ts">
import { type MedicaidExpansion, stateExpansionSentences } from '@mfcd/shared'
import { computed } from 'vue'

// A line per state without full Medicaid expansion, under a view whose state columns are too narrow
// for a marker (the Overlaps table). Nothing when every state has adopted full expansion.

const props = defineProps<{
  states: readonly {
    id: string
    name: string
    medicaidExpansion: MedicaidExpansion
    hasList: boolean
  }[]
}>()

const lines = computed(() =>
  props.states.flatMap((s) => {
    const sentences = stateExpansionSentences(s.name, {
      medicaidExpansion: s.medicaidExpansion,
      published: s.hasList ? {} : null,
    })
    return sentences.length > 0 ? [{ id: s.id, text: sentences.join(' ') }] : []
  }),
)
</script>

<template>
  <ul v-if="lines.length > 0" class="max-w-prose space-y-1 text-sm text-muted-foreground">
    <li v-for="l in lines" :key="l.id">{{ l.text }}</li>
  </ul>
</template>
