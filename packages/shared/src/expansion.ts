import type { MedicaidExpansion, StateStatus } from './enums'
import {
  formatCount,
  type PublicStateSummary,
  stateDescription,
  stateStatusLabels,
  statesWithListText,
} from './public'

// Medicaid expansion (project lead, 2026-12-19). H.R.1's work requirements, and so the medically
// frail exemption, apply to the Medicaid expansion group, and to adults covered through a waiver
// equivalent to minimum essential coverage (SSA §1902(xx)(9)(A)(i)(II)). Admins set
// `states.medicaid_expansion` per state (Versions page): `full`, `partial` (a waiver) or `none`;
// no list of states lives in code. A `none` state does not need a frailty code list; a `partial`
// state needs one like a `full` state, and carries a marker. A published list wins: a `none`
// state that published a list (its own program) shows it like any other state, with a note.
// Wording is provisional (docs/legal-review.md, "Medicaid expansion").

/** The facts a note needs: expansion, and whether the state has a list on this site. */
export interface ExpansionFacts {
  medicaidExpansion: MedicaidExpansion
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

/** The marker beside a state with a partial expansion, and its picker words. */
export const PARTIAL_EXPANSION_MARKER = 'Partial Medicaid expansion'

/** A state with a partial expansion, list or not: the note and the marker's tooltip. */
export const PARTIAL_EXPANSION_TEXT =
  'Covers some adults through a Medicaid waiver instead of full expansion. The work requirement can apply to waiver coverage.'

/** The marker beside a state's name: null for full expansion. */
export function expansionMarkerText(expansion: MedicaidExpansion): string | null {
  if (expansion === 'full') return null
  return expansion === 'partial' ? PARTIAL_EXPANSION_MARKER : NO_EXPANSION_MARKER
}

/** A state's status words: `stateStatusLabels`, except for a state that needs no list. */
export function stateStatusText(s: {
  status: StateStatus
  medicaidExpansion: MedicaidExpansion
  published: object | null
}): string {
  return noExpansionNoList(s) ? NO_EXPANSION_MARKER : stateStatusLabels[s.status]
}

/** The note for a state, or null when it has adopted full expansion. */
export function expansionNote(facts: ExpansionFacts): string | null {
  if (facts.medicaidExpansion === 'full') return null
  if (facts.medicaidExpansion === 'partial') return PARTIAL_EXPANSION_TEXT
  return facts.hasList ? NO_EXPANSION_OWN_PROGRAM_TEXT : NO_EXPANSION_TEXT
}

/**
 * Without expansion and without a published list: drawn hatched grey, never "still to publish".
 * A partial expansion needs a list, so it is never this.
 */
export function noExpansionNoList(s: {
  medicaidExpansion: MedicaidExpansion
  published: object | null
}): boolean {
  return s.medicaidExpansion === 'none' && s.published === null
}

/**
 * After the home page's count of lists: how many states have not adopted expansion, and how
 * many have a partial expansion, in one sentence. Null when there are neither.
 */
export function statesWithoutExpansionText(none: number, partial: number): string | null {
  const partialVerb = partial === 1 ? 'has' : 'have'
  if (none === 0) {
    if (partial === 0) return null
    const subject = partial === 1 ? '1 state has' : `${formatCount(partial)} states have`
    return `${subject} a partial Medicaid expansion through a waiver.`
  }
  const subject = none === 1 ? '1 state has' : `${formatCount(none)} states have`
  const head = `${subject} not adopted Medicaid expansion`
  return partial === 0
    ? `${head}.`
    : `${head}, and ${formatCount(partial)} ${partialVerb} a partial expansion through a waiver.`
}

/** A state's words in a picker (a native option holds no tooltip): the name, and its expansion. */
export function stateOptionText(s: { name: string; medicaidExpansion: MedicaidExpansion }): string {
  if (s.medicaidExpansion === 'full') return s.name
  return s.medicaidExpansion === 'partial'
    ? `${s.name} (partial Medicaid expansion)`
    : `${s.name} (no Medicaid expansion)`
}

/**
 * The count line on the home page and `/states`, in the Vue pages and the server-rendered HTML:
 * how many states have a list, then, when any, how many have not adopted expansion and how many
 * have a partial one (with a list or not, so the numbers are true). States without expansion and without a list are never
 * counted as still to publish.
 */
export function stateCountsText(
  items: readonly { medicaidExpansion: MedicaidExpansion; published: object | null }[],
): string {
  const withList = items.filter((s) => s.published !== null).length
  const none = items.filter((s) => s.medicaidExpansion === 'none').length
  const partial = items.filter((s) => s.medicaidExpansion === 'partial').length
  const counts = statesWithListText(withList)
  const expansion = statesWithoutExpansionText(none, partial)
  return expansion === null ? counts : `${counts} ${expansion}`
}

/**
 * The state page's sentences, in the Vue page and the server-rendered HTML: the note with the
 * state's name. Empty for a full-expansion state.
 */
export function stateExpansionSentences(
  name: string,
  s: { medicaidExpansion: MedicaidExpansion; published: object | null },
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
  return noExpansionNoList(state)
    ? stateExpansionSentences(state.name, state).join(' ')
    : stateDescription(state)
}

/**
 * Under a search result, when states without Medicaid expansion (`none`) list the code: their
 * names. Null when there are none (a partial expansion's list is not its own program).
 */
export function listedWithoutExpansionText(names: readonly string[]): string | null {
  if (names.length === 0) return null
  return names.length === 1
    ? `${names[0] ?? ''} has not adopted Medicaid expansion; its list is from the state’s own program.`
    : `${names.join(', ')} have not adopted Medicaid expansion; their lists are from the states’ own programs.`
}
