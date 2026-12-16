<script setup lang="ts">
import {
  type CodeSystem,
  codeSystemLabels,
  codeSystems,
  type DraftBulkEditRequest,
  draftBulkEditResponseSchema,
  type DraftBulkEditResponse,
  type DraftEntryEdit,
  draftEntryDropResponseSchema,
  draftEntryEditResponseSchema,
  type DraftEntryFilter,
  type DraftEntryItem,
  draftEntriesResponseSchema,
  type Qualification,
  type QualificationBasis,
  qualificationBasisLabels,
  qualificationBasisOptions,
  qualificationLabels,
  qualificationOptions,
} from '@mfcd/shared'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, onUnmounted, reactive, ref, useId, watch } from 'vue'

import InfoTip from '../ui/InfoTip.vue'
import { getJson, sendJson } from '../../lib/api'

// The draft editor (docs/ingestion.md, "Correcting a published list"): the draft's entries by
// filter, a bulk change of every row the filter matches (preview first, then apply), and
// one-row edits. Loaded on demand by the draft page. After a write it invalidates the page's
// queries under ['admin', 'draft', id], so the draft, its checks and this list load again.
const props = defineProps<{ versionId: number }>()

const id = useId()
const queryClient = useQueryClient()
const base = computed(() => `/api/admin/drafts/${String(props.versionId)}`)
const PAGE_SIZE = 50
/** Joins a category and its subcategory into one menu value. */
const SEP = '\u001f'

// --- Filters ----------------------------------------------------------------------------------
interface Filters {
  part: string | null
  /** `category SEP subcategory`. */
  category: string | null
  codeSystem: CodeSystem | null
  qualification: Qualification | null
  qualificationValue: string | null
}
const filters = reactive<Filters>({
  part: null,
  category: null,
  codeSystem: null,
  qualification: null,
  qualificationValue: null,
})
const search = ref('')
const q = ref('')
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => (q.value = value.trim()), 300)
})
onUnmounted(() => {
  clearTimeout(searchTimer)
})
const page = ref(1)

const filter = computed<DraftEntryFilter>(() => {
  const f: DraftEntryFilter = {}
  if (filters.part !== null) f.part = filters.part
  if (filters.category !== null) {
    const [category = '', subcategory = ''] = filters.category.split(SEP)
    f.stateCategory = category
    f.stateSubcategory = subcategory
  }
  if (filters.codeSystem !== null) f.codeSystem = filters.codeSystem
  if (filters.qualification !== null) f.qualification = filters.qualification
  if (filters.qualificationValue !== null) f.qualificationValue = filters.qualificationValue
  if (q.value !== '') f.q = q.value
  return f
})
watch(filter, () => {
  page.value = 1
})

const entriesQuery = useQuery({
  queryKey: computed(() => [
    'admin',
    'draft',
    String(props.versionId),
    'entries',
    filter.value,
    page.value,
  ]),
  queryFn: () => {
    const params = new URLSearchParams({
      ...filter.value,
      page: String(page.value),
      pageSize: String(PAGE_SIZE),
    })
    return getJson(`${base.value}/entries?${params.toString()}`, draftEntriesResponseSchema)
  },
  placeholderData: keepPreviousData,
})
const data = computed(() => entriesQuery.data.value)
const total = computed(() => data.value?.total ?? 0)
const facets = computed(() => data.value?.facets)

const n = (value: number) => value.toLocaleString('en-US')
const rows = (count: number) => `${n(count)} ${count === 1 ? 'row' : 'rows'}`
const withCount = (label: string, count: number) => `${label} (${n(count)})`
const showSourceValue = computed(
  () =>
    filters.qualificationValue !== null ||
    (facets.value?.qualificationValue.some((v) => v.value !== '') ?? false),
)
const lastRow = computed(() => Math.min(page.value * PAGE_SIZE, total.value))

async function reload() {
  await queryClient.invalidateQueries({ queryKey: ['admin', 'draft', String(props.versionId)] })
}

// --- Bulk change ------------------------------------------------------------------------------
type BulkField =
  'qualification' | 'qualificationBasis' | 'codeSystem' | 'category' | 'tier' | 'drop'
const bulkLabels: Record<BulkField, string> = {
  qualification: 'Qualification',
  qualificationBasis: 'Qualification basis',
  codeSystem: 'Code system',
  category: 'Category',
  tier: 'Tier',
  drop: 'Drop the rows',
}
const bulkField = ref<BulkField | ''>('')
const bulkValue = ref('')
const bulkCategory = ref('')
const bulkSubcategory = ref('')
const bulkTier = ref('')
const valueOptions = computed<{ value: string; label: string }[]>(() => {
  switch (bulkField.value) {
    case 'qualification':
      return qualificationOptions.map((value) => ({ value, label: qualificationLabels[value] }))
    case 'qualificationBasis':
      return qualificationBasisOptions.map((value) => ({
        value,
        label: qualificationBasisLabels[value],
      }))
    case 'codeSystem':
      return codeSystems.map((value) => ({ value, label: codeSystemLabels[value] }))
    default:
      return []
  }
})
watch(bulkField, () => {
  bulkValue.value = ''
})

/** The bulk request without `preview`, or null until the change is chosen. */
const bulkRequest = computed<Omit<DraftBulkEditRequest, 'preview'> | null>(() => {
  const f = filter.value
  switch (bulkField.value) {
    case '':
      return null
    case 'drop':
      return { filter: f, drop: true }
    case 'category':
      return bulkCategory.value.trim() === ''
        ? null
        : {
            filter: f,
            set: {
              stateCategory: bulkCategory.value.trim(),
              stateSubcategory: bulkSubcategory.value.trim(),
            },
          }
    case 'tier':
      return bulkTier.value.trim() === ''
        ? null
        : { filter: f, set: { tier: bulkTier.value.trim() } }
    case 'qualification':
      return bulkValue.value === ''
        ? null
        : { filter: f, set: { qualification: bulkValue.value as Qualification } }
    case 'qualificationBasis':
      return bulkValue.value === ''
        ? null
        : { filter: f, set: { qualificationBasis: bulkValue.value as QualificationBasis } }
    case 'codeSystem':
      return bulkValue.value === ''
        ? null
        : { filter: f, set: { codeSystem: bulkValue.value as CodeSystem } }
  }
})
const preview = ref<DraftBulkEditResponse | null>(null)
const applied = ref<string | null>(null)
watch(bulkRequest, () => {
  preview.value = null
  bulk.reset()
})

const bulk = useMutation({
  mutationFn: (body: DraftBulkEditRequest) =>
    sendJson('POST', `${base.value}/entries/bulk`, body, draftBulkEditResponseSchema),
  onSuccess: async (result) => {
    if (result.preview) {
      preview.value = result
      return
    }
    preview.value = null
    applied.value =
      bulkField.value === 'drop'
        ? `${rows(result.changed)} dropped.`
        : `${rows(result.changed)} changed.`
    await reload()
  },
})
function runBulk(previewOnly: boolean) {
  if (!bulkRequest.value) return
  applied.value = null
  bulk.mutate({ ...bulkRequest.value, preview: previewOnly })
}
const previewText = computed(() => {
  const p = preview.value
  if (!p) return ''
  if (p.changed === 0) return 'No rows will change.'
  const verb = bulkField.value === 'drop' ? 'will be dropped' : 'will change'
  return `${rows(p.changed)} ${verb}.`
})
const misfitText = computed(() => {
  const p = preview.value
  if (!p || p.misfits === 0) return ''
  const system = codeSystemLabels[bulkValue.value as CodeSystem]
  return `${rows(p.misfits)} ${p.misfits === 1 ? 'does' : 'do'} not fit ${system} and ${p.misfits === 1 ? 'stays' : 'stay'} unchanged.`
})

// --- One row ----------------------------------------------------------------------------------
const editing = ref<number | null>(null)
const dropping = ref<number | null>(null)
interface RowForm {
  rawCode: string
  codeSystem: CodeSystem
  qualification: Qualification
  qualificationBasis: QualificationBasis
  description: string
  category: string
  subcategory: string
}
const form = reactive<RowForm>({
  rawCode: '',
  codeSystem: 'icd10cm',
  qualification: 'unknown',
  qualificationBasis: 'published',
  description: '',
  category: '',
  subcategory: '',
})
const rowName = (r: DraftEntryItem) => r.sourceLocator ?? r.rawCode

function startEdit(r: DraftEntryItem) {
  editing.value = r.id
  dropping.value = null
  editRow.reset()
  Object.assign(form, {
    rawCode: r.rawCode,
    codeSystem: r.codeSystem,
    qualification: r.qualification,
    qualificationBasis: r.qualificationBasis,
    description: r.descriptionPublished ?? '',
    category: r.stateCategory,
    subcategory: r.stateSubcategory,
  })
}

/** Only the fields the admin changed. */
function changes(r: DraftEntryItem): DraftEntryEdit | null {
  const edit: DraftEntryEdit = {}
  const rawCode = form.rawCode.trim()
  if (rawCode !== r.rawCode) edit.rawCode = rawCode
  if (form.codeSystem !== r.codeSystem) edit.codeSystem = form.codeSystem
  if (form.qualification !== r.qualification) edit.qualification = form.qualification
  if (form.qualificationBasis !== r.qualificationBasis) {
    edit.qualificationBasis = form.qualificationBasis
  }
  const description = form.description.trim()
  if (description !== (r.descriptionPublished ?? '')) {
    edit.descriptionPublished = description === '' ? null : description
  }
  if (form.category.trim() !== r.stateCategory) edit.stateCategory = form.category.trim()
  if (form.subcategory.trim() !== r.stateSubcategory) {
    edit.stateSubcategory = form.subcategory.trim()
  }
  return Object.keys(edit).length === 0 ? null : edit
}

const editRow = useMutation({
  mutationFn: ({ entryId, edit }: { entryId: number; edit: DraftEntryEdit }) =>
    sendJson(
      'PATCH',
      `${base.value}/entries/${String(entryId)}`,
      edit,
      draftEntryEditResponseSchema,
    ),
  onSuccess: async () => {
    editing.value = null
    await reload()
  },
})
function saveEdit(r: DraftEntryItem) {
  const edit = changes(r)
  if (edit === null) {
    editing.value = null
    return
  }
  editRow.mutate({ entryId: r.id, edit })
}

const dropRow = useMutation({
  mutationFn: (entryId: number) =>
    sendJson(
      'POST',
      `${base.value}/entries/${String(entryId)}/drop`,
      {},
      draftEntryDropResponseSchema,
    ),
  onSuccess: async () => {
    dropping.value = null
    await reload()
  },
})

const inputClass =
  'mt-1 block w-full rounded border border-input-border bg-background px-2 py-1 text-foreground'
const smallButton = 'rounded border border-border px-2 py-0.5 text-sm hover:bg-surface'
const primaryButton =
  'rounded bg-primary px-3 py-1 text-sm text-on-primary hover:bg-primary-hover disabled:opacity-60'
/** What the less obvious controls do, in their info buttons' tooltips. */
const help = {
  sourceValue:
    'This is the value the state wrote in the column that sets the qualification, such as Y or N. Use it to find rows that were read the wrong way.',
  bulk: 'The change applies to every row that matches the filters, on every page. The preview counts the rows first, and nothing changes until you apply it.',
  codeSystem:
    'Each code is read again in the new code system. Rows whose code does not fit it keep all their old values.',
  subcategory:
    'The rows get this subcategory along with the new category. Leave it empty to give them none.',
  tier: 'Enter the tier as the state writes it, such as Tier 2. Every row shown gets the same tier.',
  search: 'This finds the text in the code as written, the code without dots, or the description.',
}
</script>

<template>
  <section class="space-y-4" :aria-labelledby="`${id}-title`">
    <div class="space-y-1">
      <h3 :id="`${id}-title`" class="font-display text-xl font-medium text-heading">
        Edit entries
      </h3>
      <p class="max-w-prose text-muted-foreground">
        Correct this draft’s rows here without the file. The checks run again after each change.
      </p>
    </div>

    <div class="flex flex-wrap items-end gap-4">
      <div v-if="facets && facets.part.length > 0">
        <label :for="`${id}-part`" class="text-sm font-medium">Sheet</label>
        <select :id="`${id}-part`" v-model="filters.part" :class="inputClass">
          <option :value="null">All sheets</option>
          <option v-for="v in facets.part" :key="v.value" :value="v.value">
            {{ withCount(v.value, v.count) }}
          </option>
        </select>
      </div>
      <div v-if="facets && facets.category.length > 0">
        <label :for="`${id}-category`" class="text-sm font-medium">Category</label>
        <select :id="`${id}-category`" v-model="filters.category" :class="inputClass">
          <option :value="null">All categories</option>
          <option
            v-for="v in facets.category"
            :key="`${v.category}${SEP}${v.subcategory}`"
            :value="`${v.category}${SEP}${v.subcategory}`"
          >
            {{
              withCount(v.subcategory ? `${v.category} / ${v.subcategory}` : v.category, v.count)
            }}
          </option>
        </select>
      </div>
      <div v-if="facets && facets.codeSystem.length > 0">
        <label :for="`${id}-system`" class="text-sm font-medium">Code system</label>
        <select :id="`${id}-system`" v-model="filters.codeSystem" :class="inputClass">
          <option :value="null">All code systems</option>
          <option v-for="v in facets.codeSystem" :key="v.value" :value="v.value">
            {{ withCount(codeSystemLabels[v.value as CodeSystem] ?? v.value, v.count) }}
          </option>
        </select>
      </div>
      <div v-if="facets && facets.qualification.length > 0">
        <label :for="`${id}-qual`" class="text-sm font-medium">Qualification</label>
        <select :id="`${id}-qual`" v-model="filters.qualification" :class="inputClass">
          <option :value="null">All qualifications</option>
          <option v-for="v in facets.qualification" :key="v.value" :value="v.value">
            {{ withCount(qualificationLabels[v.value as Qualification] ?? v.value, v.count) }}
          </option>
        </select>
      </div>
      <div v-if="facets && showSourceValue">
        <label :for="`${id}-value`" class="text-sm font-medium">Source value</label
        ><InfoTip label="Source value" :text="help.sourceValue" />
        <select :id="`${id}-value`" v-model="filters.qualificationValue" :class="inputClass">
          <option :value="null">All values</option>
          <option v-for="v in facets.qualificationValue" :key="v.value" :value="v.value">
            {{ withCount(v.value === '' ? 'Blank' : v.value, v.count) }}
          </option>
        </select>
      </div>
      <div>
        <label :for="`${id}-search`" class="text-sm font-medium">Search</label
        ><InfoTip label="Search" :text="help.search" />
        <input
          :id="`${id}-search`"
          v-model="search"
          type="search"
          maxlength="200"
          :class="inputClass"
          placeholder="Code or description"
        />
      </div>
    </div>

    <p v-if="entriesQuery.error.value" role="alert" class="text-danger">
      The entries could not be loaded: {{ entriesQuery.error.value.message }}
    </p>
    <p v-if="data" aria-live="polite" class="font-medium">
      {{ total === 1 ? '1 row matches.' : `${rows(total)} match.` }}
    </p>

    <div
      v-if="data"
      role="group"
      :aria-labelledby="`${id}-bulk`"
      class="space-y-3 rounded border border-border p-3"
    >
      <div class="flex items-center">
        <h4 :id="`${id}-bulk`" class="font-medium">Change the rows shown</h4>
        <InfoTip label="Change the rows shown" :text="help.bulk" />
      </div>
      <div class="flex flex-wrap items-end gap-3">
        <div>
          <label :for="`${id}-bulk-field`" class="text-sm font-medium">Change</label>
          <select :id="`${id}-bulk-field`" v-model="bulkField" :class="inputClass">
            <option value="" disabled>Choose a change</option>
            <option v-for="(label, value) in bulkLabels" :key="value" :value="value">
              {{ label }}
            </option>
          </select>
        </div>
        <div v-if="valueOptions.length > 0">
          <label :for="`${id}-bulk-value`" class="text-sm font-medium">New value</label
          ><InfoTip v-if="bulkField === 'codeSystem'" label="New value" :text="help.codeSystem" />
          <select :id="`${id}-bulk-value`" v-model="bulkValue" :class="inputClass">
            <option value="" disabled>Choose a value</option>
            <option v-for="o in valueOptions" :key="o.value" :value="o.value">
              {{ o.label }}
            </option>
          </select>
        </div>
        <template v-if="bulkField === 'category'">
          <div>
            <label :for="`${id}-bulk-cat`" class="text-sm font-medium">New category</label>
            <input
              :id="`${id}-bulk-cat`"
              v-model="bulkCategory"
              maxlength="200"
              :class="inputClass"
            />
          </div>
          <div>
            <label :for="`${id}-bulk-sub`" class="text-sm font-medium">New subcategory</label
            ><InfoTip label="New subcategory" :text="help.subcategory" />
            <input
              :id="`${id}-bulk-sub`"
              v-model="bulkSubcategory"
              maxlength="200"
              :class="inputClass"
            />
          </div>
        </template>
        <div v-if="bulkField === 'tier'">
          <label :for="`${id}-bulk-tier`" class="text-sm font-medium">New tier</label
          ><InfoTip label="New tier" :text="help.tier" />
          <input :id="`${id}-bulk-tier`" v-model="bulkTier" maxlength="200" :class="inputClass" />
        </div>
        <button
          v-if="!preview"
          type="button"
          :class="smallButton"
          :disabled="bulkRequest === null || total === 0 || bulk.isPending.value"
          @click="runBulk(true)"
        >
          Preview the change
        </button>
      </div>
      <div v-if="preview" class="flex flex-wrap items-center gap-3">
        <p class="font-medium">{{ previewText }}</p>
        <p v-if="misfitText">{{ misfitText }}</p>
        <button
          v-if="preview.changed > 0"
          type="button"
          :class="primaryButton"
          :disabled="bulk.isPending.value"
          @click="runBulk(false)"
        >
          {{
            bulkField === 'drop'
              ? `Drop ${rows(preview.changed)}`
              : `Apply to ${rows(preview.changed)}`
          }}
        </button>
        <button type="button" :class="smallButton" @click="preview = null">Cancel</button>
      </div>
      <p v-if="bulk.error.value" role="alert" class="text-danger">
        The rows were not changed: {{ bulk.error.value.message }}
      </p>
    </div>
    <p v-if="applied" role="status" class="font-medium">{{ applied }}</p>
    <p v-if="editRow.error.value" role="alert" class="text-danger">
      The row was not saved: {{ editRow.error.value.message }}
    </p>
    <p v-if="dropRow.error.value" role="alert" class="text-danger">
      The row was not dropped: {{ dropRow.error.value.message }}
    </p>

    <div v-if="data && data.items.length > 0" class="overflow-x-auto">
      <table class="w-full border-collapse text-left text-sm">
        <caption class="sr-only">
          Entries of this draft
        </caption>
        <thead class="border-b border-border text-muted-foreground">
          <tr>
            <th scope="col" class="py-2 pr-3 font-medium">Code</th>
            <th scope="col" class="py-2 pr-3 font-medium">Code system</th>
            <th scope="col" class="py-2 pr-3 font-medium">Description</th>
            <th scope="col" class="py-2 pr-3 font-medium">Category</th>
            <th scope="col" class="py-2 pr-3 font-medium">Qualification</th>
            <th scope="col" class="py-2 pr-3 font-medium">Source value</th>
            <th scope="col" class="py-2 pr-3 font-medium">Sheet and row</th>
            <th scope="col" class="py-2 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="r in data.items" :key="r.id">
            <tr class="border-b border-border align-top">
              <td class="py-1.5 pr-3 font-mono">{{ r.rawCode }}</td>
              <td class="py-1.5 pr-3">{{ codeSystemLabels[r.codeSystem] }}</td>
              <td class="py-1.5 pr-3 whitespace-pre-line">{{ r.descriptionPublished }}</td>
              <td class="py-1.5 pr-3">
                {{
                  r.stateSubcategory
                    ? `${r.stateCategory} / ${r.stateSubcategory}`
                    : r.stateCategory
                }}
                <span v-if="r.tier" class="block text-xs text-muted-foreground">{{ r.tier }}</span>
              </td>
              <td class="py-1.5 pr-3">
                {{ qualificationLabels[r.qualification] }}
                <span
                  v-if="r.qualificationBasis === 'inferred'"
                  class="block text-xs text-muted-foreground"
                  >{{ qualificationBasisLabels.inferred }}</span
                >
              </td>
              <td class="py-1.5 pr-3">{{ r.qualificationValue }}</td>
              <td class="py-1.5 pr-3">{{ r.sourceLocator ?? r.sourcePart }}</td>
              <td class="py-1.5">
                <div class="flex flex-wrap gap-1">
                  <button
                    type="button"
                    :class="smallButton"
                    :aria-label="`Edit row ${rowName(r)}`"
                    @click="startEdit(r)"
                  >
                    Edit
                  </button>
                  <button
                    v-if="dropping !== r.id"
                    type="button"
                    :class="smallButton"
                    :aria-label="`Drop row ${rowName(r)}`"
                    @click="dropping = r.id"
                  >
                    Drop
                  </button>
                  <template v-else>
                    <button
                      type="button"
                      class="rounded bg-danger px-2 py-0.5 text-sm text-on-primary"
                      :aria-label="`Yes, drop row ${rowName(r)}`"
                      :disabled="dropRow.isPending.value"
                      @click="dropRow.mutate(r.id)"
                    >
                      Yes, drop it
                    </button>
                    <button type="button" :class="smallButton" @click="dropping = null">
                      Keep it
                    </button>
                  </template>
                </div>
              </td>
            </tr>
            <tr v-if="editing === r.id" class="border-b border-border">
              <td colspan="8" class="py-3">
                <fieldset class="grid gap-3 rounded border border-border p-3 md:grid-cols-3">
                  <legend class="px-1 font-medium">Edit row {{ rowName(r) }}</legend>
                  <div>
                    <label :for="`${id}-e-code`" class="text-sm">Code</label>
                    <input
                      :id="`${id}-e-code`"
                      v-model="form.rawCode"
                      maxlength="200"
                      :class="inputClass"
                    />
                  </div>
                  <div>
                    <label :for="`${id}-e-system`" class="text-sm">Code system</label
                    ><InfoTip label="Code system" :text="help.codeSystem" />
                    <select :id="`${id}-e-system`" v-model="form.codeSystem" :class="inputClass">
                      <option v-for="s in codeSystems" :key="s" :value="s">
                        {{ codeSystemLabels[s] }}
                      </option>
                    </select>
                  </div>
                  <div>
                    <label :for="`${id}-e-qual`" class="text-sm">Qualification</label>
                    <select :id="`${id}-e-qual`" v-model="form.qualification" :class="inputClass">
                      <option v-for="o in qualificationOptions" :key="o" :value="o">
                        {{ qualificationLabels[o] }}
                      </option>
                    </select>
                  </div>
                  <div class="md:col-span-3">
                    <label :for="`${id}-e-basis`" class="text-sm">Qualification basis</label>
                    <select
                      :id="`${id}-e-basis`"
                      v-model="form.qualificationBasis"
                      :class="inputClass"
                    >
                      <option v-for="o in qualificationBasisOptions" :key="o" :value="o">
                        {{ qualificationBasisLabels[o] }}
                      </option>
                    </select>
                  </div>
                  <div class="md:col-span-3">
                    <label :for="`${id}-e-desc`" class="text-sm">Description</label>
                    <textarea
                      :id="`${id}-e-desc`"
                      v-model="form.description"
                      rows="2"
                      :class="inputClass"
                    />
                  </div>
                  <div>
                    <label :for="`${id}-e-cat`" class="text-sm">Category</label>
                    <input
                      :id="`${id}-e-cat`"
                      v-model="form.category"
                      maxlength="200"
                      :class="inputClass"
                    />
                  </div>
                  <div>
                    <label :for="`${id}-e-sub`" class="text-sm">Subcategory</label>
                    <input
                      :id="`${id}-e-sub`"
                      v-model="form.subcategory"
                      maxlength="200"
                      :class="inputClass"
                    />
                  </div>
                  <div class="flex gap-2 md:col-span-3">
                    <button
                      type="button"
                      :class="primaryButton"
                      :disabled="editRow.isPending.value"
                      @click="saveEdit(r)"
                    >
                      Save
                    </button>
                    <button type="button" :class="smallButton" @click="editing = null">
                      Cancel
                    </button>
                  </div>
                </fieldset>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <p v-else-if="data" class="text-muted-foreground">
      No rows match these filters. Choose other values or clear the search.
    </p>

    <div v-if="total > PAGE_SIZE" class="flex items-center gap-3">
      <button type="button" :class="smallButton" :disabled="page === 1" @click="page--">
        Previous page
      </button>
      <span>Rows {{ n((page - 1) * PAGE_SIZE + 1) }}–{{ n(lastRow) }} of {{ n(total) }}</span>
      <button type="button" :class="smallButton" :disabled="lastRow >= total" @click="page++">
        Next page
      </button>
    </div>
  </section>
</template>
