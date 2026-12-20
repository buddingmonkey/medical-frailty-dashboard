<script setup lang="ts">
import {
  draftSummarySchema,
  type MedicaidExpansion,
  medicaidExpansionResponseSchema,
  rollbackResponseSchema,
  stateListResponseSchema,
  type VersionListItem,
  versionListResponseSchema,
} from '@mfcd/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, useId, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { z } from 'zod'

import { formatTimestampDate } from '../../lib/admin-watch'
import CoverageUpdate from '../../components/admin/CoverageUpdate.vue'
import InfoTip from '../../components/ui/InfoTip.vue'
import { getJson, sendJson } from '../../lib/api'

// A state's versions, and rollback (docs/data-model.md): an earlier version becomes the public
// list again in one step; its rows never left D1.
const id = useId()
const router = useRouter()
const queryClient = useQueryClient()
const statesQuery = useQuery({
  queryKey: ['admin', 'states'],
  queryFn: async () => (await getJson('/api/admin/states', stateListResponseSchema)).items,
  staleTime: Infinity,
})
const stateId = ref('')
const stateName = computed(
  () => statesQuery.data.value?.find((s) => s.id === stateId.value)?.name ?? '',
)
const versionsQuery = useQuery({
  queryKey: computed(() => ['admin', 'versions', stateId.value]),
  queryFn: async () =>
    (await getJson(`/api/admin/states/${stateId.value}/versions`, versionListResponseSchema)).items,
  enabled: computed(() => stateId.value !== ''),
})

// Medicaid expansion (project lead, 2026-12-19): H.R.1's work requirements, and so the medically
// frail exemption, apply to the expansion group and to waiver coverage. One setting per state,
// full, partial (a waiver) or none; public pages read it.
const expansionQuery = useQuery({
  queryKey: computed(() => ['admin', 'medicaid-expansion', stateId.value]),
  queryFn: async () =>
    getJson(
      `/api/admin/states/${stateId.value}/medicaid-expansion`,
      medicaidExpansionResponseSchema,
    ),
  enabled: computed(() => stateId.value !== ''),
})
/** The box as the admin left it; null until they change it. */
const expansionChoice = ref<MedicaidExpansion | null>(null)
const expansionValue = computed(
  () => expansionChoice.value ?? expansionQuery.data.value?.medicaidExpansion ?? 'full',
)
const expansionOptions: readonly { value: MedicaidExpansion; label: string }[] = [
  { value: 'full', label: 'Full expansion' },
  { value: 'partial', label: 'Partial expansion (waiver)' },
  { value: 'none', label: 'No expansion' },
]
const expansionSavedText: Record<MedicaidExpansion, string> = {
  full: 'has adopted Medicaid expansion.',
  partial: 'has a partial Medicaid expansion through a waiver.',
  none: 'has not adopted Medicaid expansion.',
}
const expansionSaved = ref<string | null>(null)
watch(stateId, () => {
  expansionChoice.value = null
  expansionSaved.value = null
})
function chooseExpansion(value: MedicaidExpansion) {
  expansionChoice.value = value
  expansionSaved.value = null
}
const saveExpansion = useMutation({
  mutationFn: (value: MedicaidExpansion) =>
    sendJson(
      'PUT',
      `/api/admin/states/${stateId.value}/medicaid-expansion`,
      { medicaidExpansion: value },
      medicaidExpansionResponseSchema,
    ),
  onSuccess: async (saved) => {
    expansionChoice.value = null
    expansionSaved.value = `Saved: ${stateName.value} ${expansionSavedText[saved.medicaidExpansion]}`
    await queryClient.invalidateQueries({ queryKey: ['admin', 'medicaid-expansion'] })
  },
})
const expansionHelp =
  'H.R.1’s work requirements, and so the medically frail exemption, apply to the Medicaid expansion group and to adults covered through a waiver equivalent to minimum essential coverage. Choose “No expansion” for a state that has not adopted expansion: public pages then say it does not need a list, and the map shows it hatched grey. Choose “Partial expansion (waiver)” for a state that covers some adults through such a waiver: it needs a list like any other state, and public pages mark it. A list the state publishes anyway still shows as usual.'

const statusLabels: Record<VersionListItem['status'], string> = {
  draft: 'Draft',
  published: 'Public now',
  superseded: 'Earlier',
  discarded: 'Discarded',
}

const confirming = ref<VersionListItem | null>(null)
const restored = ref<number | null>(null)
watch(stateId, () => {
  confirming.value = null
  restored.value = null
})

const rollback = useMutation({
  mutationFn: (v: VersionListItem) =>
    sendJson(
      'POST',
      `/api/admin/states/${stateId.value}/rollback`,
      { versionId: v.id },
      rollbackResponseSchema,
    ),
  onSuccess: async (_, v) => {
    restored.value = v.versionNo
    confirming.value = null
    await queryClient.invalidateQueries({ queryKey: ['admin'] })
  },
})

// A copy of a published or earlier version, to correct in the draft editor (docs/ingestion.md,
// "Correcting a published list").
const copyable = (v: VersionListItem) => v.status === 'published' || v.status === 'superseded'
const copy = useMutation({
  mutationFn: (v: VersionListItem) =>
    sendJson(
      'POST',
      '/api/admin/drafts',
      { stateId: stateId.value, fromVersionId: v.id },
      z.object({ item: draftSummarySchema }),
    ),
  onSuccess: async ({ item }) => {
    await queryClient.invalidateQueries({ queryKey: ['admin'] })
    await router.push(`/admin/drafts/${String(item.id)}`)
  },
})

const n = (value: number) => value.toLocaleString('en-US')
const smallButton = 'rounded border border-border px-3 py-1 text-sm hover:bg-surface'
/** What Restore does, in the info button at the head of the actions column. */
const restoreHelp =
  'Restore makes an earlier version public at once, after a second click. The version that is public now becomes an earlier one and can be restored the same way.'
const copyHelp =
  'Copy puts every row of the version into a new draft, where you can correct rows without the file. The public list does not change until you publish the draft.'
</script>

<template>
  <section class="space-y-6">
    <div class="space-y-2">
      <h2 class="font-display text-2xl font-medium text-heading">Versions</h2>
      <p class="max-w-prose text-muted-foreground">
        This page lists every version of a state’s list. One version is public at a time, and an
        earlier one can be made public again. It also sets the state’s Medicaid expansion: full,
        partial through a waiver, or none.
      </p>
    </div>
    <div class="max-w-xs">
      <label :for="`${id}-state`" class="font-medium">State</label>
      <select
        :id="`${id}-state`"
        v-model="stateId"
        class="mt-1 block w-full rounded border border-input-border bg-background px-3 py-1.5"
      >
        <option value="" disabled>Choose a state</option>
        <option v-for="s in statesQuery.data.value ?? []" :key="s.id" :value="s.id">
          {{ s.name }}
        </option>
      </select>
    </div>

    <div v-if="stateId && expansionQuery.data.value" class="space-y-2">
      <div class="flex flex-wrap items-center gap-3">
        <div role="radiogroup" :aria-labelledby="`${id}-expansion`" class="space-y-1">
          <p class="font-medium">
            <span :id="`${id}-expansion`">{{ stateName }}: Medicaid expansion</span
            ><InfoTip label="Medicaid expansion" :text="expansionHelp" />
          </p>
          <span class="flex flex-wrap gap-x-4 gap-y-1">
            <label v-for="o in expansionOptions" :key="o.value" class="flex items-center gap-2">
              <input
                type="radio"
                :name="`${id}-expansion-choice`"
                class="size-4"
                :value="o.value"
                :checked="expansionValue === o.value"
                @change="chooseExpansion(o.value)"
              />
              {{ o.label }}
            </label>
          </span>
        </div>
        <button
          type="button"
          :class="smallButton"
          :disabled="
            expansionChoice === null ||
            expansionChoice === expansionQuery.data.value.medicaidExpansion ||
            saveExpansion.isPending.value
          "
          aria-label="Save Medicaid expansion"
          @click="saveExpansion.mutate(expansionValue)"
        >
          Save
        </button>
      </div>
      <p v-if="expansionSaved" role="status">{{ expansionSaved }}</p>
      <p v-if="saveExpansion.error.value" role="alert" class="text-danger">
        The setting was not saved: {{ saveExpansion.error.value.message }}
      </p>
    </div>

    <p v-if="restored !== null" role="status" class="font-medium">
      v{{ restored }} is public again for {{ stateName }}.
    </p>
    <CoverageUpdate
      v-if="restored !== null && rollback.data.value?.warning"
      :key="restored"
      :warning="rollback.data.value.warning"
      :pending="rollback.data.value.coveragePending"
    />
    <p v-if="copy.error.value" role="alert" class="text-danger">
      The version was not copied: {{ copy.error.value.message }}
    </p>
    <p v-if="rollback.error.value" role="alert" class="text-danger">
      The version was not restored: {{ rollback.error.value.message }}
    </p>

    <template v-if="stateId && versionsQuery.data.value">
      <p v-if="versionsQuery.data.value.length === 0" class="text-muted-foreground">
        {{ stateName }} has no versions yet.
      </p>
      <div v-else class="overflow-x-auto">
        <table class="w-full border-collapse text-left text-sm">
          <caption class="sr-only">
            Versions of
            {{
              stateName
            }}
          </caption>
          <thead class="border-b border-border text-muted-foreground">
            <tr>
              <th scope="col" class="py-2 pr-4 font-medium">Status</th>
              <th scope="col" class="py-2 pr-4 font-medium">Version</th>
              <th scope="col" class="py-2 pr-4 text-right font-medium">Entries</th>
              <th scope="col" class="py-2 pr-4 font-medium">Started</th>
              <th scope="col" class="py-2 pr-4 font-medium">Published</th>
              <th scope="col" class="py-2 font-medium">
                <span class="sr-only">Actions</span>
                <InfoTip
                  v-if="versionsQuery.data.value.some(copyable)"
                  label="Copy to a new draft"
                  :text="copyHelp"
                />
                <InfoTip
                  v-if="versionsQuery.data.value.some((v) => v.status === 'superseded')"
                  label="Restore"
                  :text="restoreHelp"
                />
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="v in versionsQuery.data.value"
              :key="v.id"
              class="border-b border-border align-top"
            >
              <td class="py-2 pr-4" :class="{ 'font-medium': v.status === 'published' }">
                {{ statusLabels[v.status] }}
              </td>
              <td class="py-2 pr-4">v{{ v.versionNo }}</td>
              <td class="py-2 pr-4 text-right">{{ n(v.rowCount) }}</td>
              <td class="py-2 pr-4">{{ formatTimestampDate(v.createdAt) }} by {{ v.createdBy }}</td>
              <td class="py-2 pr-4">
                <template v-if="v.publishedAt"
                  >{{ formatTimestampDate(v.publishedAt) }} by {{ v.publishedBy }}</template
                >
              </td>
              <td class="flex flex-wrap items-center gap-2 py-2">
                <RouterLink
                  v-if="v.status === 'draft'"
                  :to="`/admin/drafts/${v.id}`"
                  class="text-link underline"
                  >Open draft v{{ v.versionNo }}</RouterLink
                >
                <template v-else-if="v.status === 'superseded'">
                  <button
                    v-if="confirming?.id !== v.id"
                    type="button"
                    :class="smallButton"
                    @click="confirming = v"
                  >
                    Restore v{{ v.versionNo }}
                  </button>
                  <span v-else class="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      class="rounded bg-primary px-3 py-1 text-sm text-on-primary"
                      :disabled="rollback.isPending.value"
                      @click="rollback.mutate(v)"
                    >
                      Yes, make v{{ v.versionNo }} public again
                    </button>
                    <button type="button" :class="smallButton" @click="confirming = null">
                      Cancel
                    </button>
                  </span>
                </template>
                <button
                  v-if="copyable(v)"
                  type="button"
                  :class="smallButton"
                  :disabled="copy.isPending.value"
                  @click="copy.mutate(v)"
                >
                  Copy v{{ v.versionNo }} to a new draft
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>
