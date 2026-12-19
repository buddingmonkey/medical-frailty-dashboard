<script setup lang="ts">
import type { CoveragePending } from '@mfcd/shared'
import { useQueryClient } from '@tanstack/vue-query'
import { onMounted, ref } from 'vue'

import { runCoverageRebuild, sleep } from '../../lib/coverage-rebuild'
import InfoTip from '../ui/InfoTip.vue'

// After a publish or rollback whose coverage recompute failed (the save stands). With `pending`
// (the database was busy: production 2026-12-19, lists of 6k to 22k entries), the page waits
// for D1's 10-second load window to pass, then runs the paced rebuild for that state itself
// (src/lib/coverage-rebuild.ts), and shows the warning only if that fails too. Without it, the
// warning says to press Rebuild coverage. The save itself is never sent again.
const props = defineProps<{
  /** The answer's `warning`: "Saved. Coverage could not be updated; …", with a reference. */
  warning: string
  pending?: CoveragePending | undefined
}>()

/** Wait before the first call, so D1's 10-second window has passed. */
const START_WAIT_MS = 10_000

const queryClient = useQueryClient()
const state = ref<'updating' | 'done' | 'failed'>(props.pending ? 'updating' : 'failed')

onMounted(async () => {
  const pending = props.pending
  if (!pending) return
  try {
    await sleep(START_WAIT_MS)
    await runCoverageRebuild(pending)
    state.value = 'done'
    await queryClient.invalidateQueries({ queryKey: ['admin'] })
  } catch {
    state.value = 'failed'
  }
})

const help =
  'The database was busy right after the save, so this page updates coverage for this state itself. Keep the page open until it finishes; it usually takes under a minute.'
</script>

<template>
  <p v-if="state === 'updating'" role="status">
    Updating coverage…
    <InfoTip label="updating coverage" :text="help" />
  </p>
  <p v-else-if="state === 'done'" role="status">Coverage is up to date.</p>
  <p v-else role="alert" class="text-danger">{{ warning }}</p>
</template>
