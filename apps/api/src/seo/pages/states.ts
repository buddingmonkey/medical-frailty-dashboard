import {
  dataLastUpdated,
  ENTRY_DEFINITION,
  formatCount,
  formatDay,
  pageDescriptions,
  pageTitles,
  type PublicStateSummary,
  expansionNote,
  SOURCE_DATE_HEADING,
  stateCountsText,
  stateStatusText,
} from '@mfcd/shared'

import { Html, html } from '../html'
import { type PageParts } from './shared'

// The state list (`/states`). Moved from seo/pages.ts (2026-11-04).

/** A state without Medicaid expansion: the note after its status, in words (no tooltip here). */
// Without a list, the status says "No Medicaid expansion" once; with one, the note follows it.
function expansionCell(s: PublicStateSummary): Html | null {
  if (s.published === null) return null
  const note = expansionNote({ medicaidExpansion: s.medicaidExpansion, hasList: true })
  return note ? html`<br />${note}` : null
}

/** Every state with its status, entries and date: the home page and `/states`. */
export function stateListTable(items: readonly PublicStateSummary[]): Html {
  return html`<table>
    <caption>
      State medical frailty code lists
    </caption>
    <thead>
      <tr>
        <th scope="col">State</th>
        <th scope="col">Status</th>
        <th scope="col">Entries</th>
        <th scope="col">${SOURCE_DATE_HEADING}</th>
      </tr>
    </thead>
    <tbody>
      ${items.map(
        (s) =>
          html`<tr>
            <th scope="row"><a href="/states/${s.slug}">${s.name}</a></th>
            <td>${stateStatusText(s)}${expansionCell(s)}</td>
            <td>${s.published ? formatCount(s.published.totalEntries) : ''}</td>
            <td>${s.published?.sourceDate ? formatDay(s.published.sourceDate) : ''}</td>
          </tr>`,
      )}
    </tbody>
  </table>`
}

export function statesPage(items: readonly PublicStateSummary[], origin: string): PageParts {
  return {
    status: 200,
    title: pageTitles.states,
    description: pageDescriptions.states,
    path: '/states',
    canonical: `${origin}/states`,
    noindex: false,
    jsonLd: [],
    dataUpdatedAt: dataLastUpdated(items),
    body: html`<h1>All states</h1>
      <p>${stateCountsText(items)}</p>
      <p>${ENTRY_DEFINITION}</p>
      ${stateListTable(items)}`,
  }
}
