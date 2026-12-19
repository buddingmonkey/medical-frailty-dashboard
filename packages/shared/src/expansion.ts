import type { StateStatus } from './enums'
import {
  formatCount,
  type PublicStateSummary,
  stateDescription,
  stateStatusLabels,
  statesWithListText,
} from './public'

// Medicaid expansion (project lead, 2026-12-19). H.R.1's work requirements, and so the medically
// frail exemption, apply to the Medicaid expansion group: a state that has not adopted expansion
// does not need a frailty code list. Admins set `states.medicaid_expansion` per state (Versions
// page); no list of states lives in code. A published list wins: a state without expansion that
// published a list (its own program) shows it like any other state, with a note. Wording is
// provisional (docs/legal-review.md, "Medicaid expansion").

/** The facts a note needs: expansion, and whether the state has a list on this site. */
export interface ExpansionFacts {
  medicaidExpansion: boolean
  hasList: boolean
}

/**
 * The words for a state without expansion: the marker beside its name, the map key, and the
 * status of a state without a list in tables and the map's card. Said once per row or view
 * (project lead, 2026-12-19): a row with this status shows no marker beside the name.
 */
export const NO_EXPANSION_MARKER = 'No Medicaid expansion'

/** A state without expansion and without a list: the note and the marker's tooltip. */
export const NO_EXPANSION_TEXT =
  'Has not adopted Medicaid expansion, so it does not need to exempt medically frail members.'

/** A state without expansion that published a list anyway. */
export const NO_EXPANSION_OWN_PROGRAM_TEXT =
  'Has not adopted Medicaid expansion. This list is from the state’s own program.'

/** A state's status words: `stateStatusLabels`, except for a state that needs no list. */
export function stateStatusText(s: {
  status: StateStatus
  medicaidExpansion: boolean
  published: object | null
}): string {
  return noExpansionNoList(s) ? NO_EXPANSION_MARKER : stateStatusLabels[s.status]
}

/** The note for a state, or null when it has adopted expansion. */
export function expansionNote(facts: ExpansionFacts): string | null {
  if (facts.medicaidExpansion) return null
  return facts.hasList ? NO_EXPANSION_OWN_PROGRAM_TEXT : NO_EXPANSION_TEXT
}

/** Without expansion and without a published list: drawn hatched grey, never "still to publish". */
export function noExpansionNoList(s: {
  medicaidExpansion: boolean
  published: object | null
}): boolean {
  return !s.medicaidExpansion && s.published === null
}

/** After the home page's count of lists, when some states have not adopted expansion. */
export function statesWithoutExpansionText(n: number): string {
  return n === 1
    ? '1 state has not adopted Medicaid expansion.'
    : `${formatCount(n)} states have not adopted Medicaid expansion.`
}

/** A state's words in a picker (a native option holds no tooltip): the name, and no expansion. */
export function stateOptionText(s: { name: string; medicaidExpansion: boolean }): string {
  return s.medicaidExpansion ? s.name : `${s.name} (no Medicaid expansion)`
}

/**
 * The count line on the home page and `/states`, in the Vue pages and the server-rendered HTML:
 * how many states have a list, then, when any, how many have not adopted expansion (with a
 * list or not, so the number is true). States without expansion and without a list are never
 * counted as still to publish.
 */
export function stateCountsText(
  items: readonly { medicaidExpansion: boolean; published: object | null }[],
): string {
  const withList = items.filter((s) => s.published !== null).length
  const withoutExpansion = items.filter((s) => !s.medicaidExpansion).length
  const counts = statesWithListText(withList)
  return withoutExpansion > 0 ? `${counts} ${statesWithoutExpansionText(withoutExpansion)}` : counts
}

/**
 * The state page's sentences, in the Vue page and the server-rendered HTML: the note with the
 * state's name. Empty for an expansion state.
 */
export function stateExpansionSentences(
  name: string,
  s: { medicaidExpansion: boolean; published: object | null },
): string[] {
  const note = expansionNote({
    medicaidExpansion: s.medicaidExpansion,
    hasList: s.published !== null,
  })
  if (note === null) return []
  return [`${name} ${note.charAt(0).toLowerCase()}${note.slice(1)}`]
}

/** A state page's meta description: `stateDescription`, or the expansion sentences without a list. */
export function stateMetaDescription(state: PublicStateSummary): string {
  return state.published === null && !state.medicaidExpansion
    ? stateExpansionSentences(state.name, state).join(' ')
    : stateDescription(state)
}

/**
 * Under a search result, when states without Medicaid expansion list the code: their names.
 * Null when every listing state has adopted expansion.
 */
export function listedWithoutExpansionText(names: readonly string[]): string | null {
  if (names.length === 0) return null
  return names.length === 1
    ? `${names[0] ?? ''} has not adopted Medicaid expansion; its list is from the state’s own program.`
    : `${names.join(', ')} have not adopted Medicaid expansion; their lists are from the states’ own programs.`
}
