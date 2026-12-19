import { describe, expect, it } from 'vitest'

import {
  expansionNote,
  listedWithoutExpansionText,
  NO_EXPANSION_MARKER,
  NO_EXPANSION_OWN_PROGRAM_TEXT,
  NO_EXPANSION_TEXT,
  noExpansionNoList,
  stateCountsText,
  stateExpansionSentences,
  stateMetaDescription,
  stateOptionText,
  stateStatusText,
  statesWithoutExpansionText,
} from './expansion'

describe('expansionNote', () => {
  it('says nothing for a state that has adopted Medicaid expansion', () => {
    expect(expansionNote({ medicaidExpansion: true, hasList: false })).toBeNull()
    expect(expansionNote({ medicaidExpansion: true, hasList: true })).toBeNull()
  })

  it('says a state without expansion and without a list does not need one', () => {
    expect(expansionNote({ medicaidExpansion: false, hasList: false })).toBe(NO_EXPANSION_TEXT)
    expect(NO_EXPANSION_TEXT).toBe(
      'Has not adopted Medicaid expansion, so it does not need to exempt medically frail members.',
    )
  })

  it('says a published list wins: it is from the state’s own program', () => {
    expect(expansionNote({ medicaidExpansion: false, hasList: true })).toBe(
      NO_EXPANSION_OWN_PROGRAM_TEXT,
    )
    expect(NO_EXPANSION_OWN_PROGRAM_TEXT).toBe(
      'Has not adopted Medicaid expansion. This list is from the state’s own program.',
    )
  })
})

describe('noExpansionNoList', () => {
  it('is true only without expansion and without a published list', () => {
    expect(noExpansionNoList({ medicaidExpansion: false, published: null })).toBe(true)
    expect(noExpansionNoList({ medicaidExpansion: false, published: {} })).toBe(false)
    expect(noExpansionNoList({ medicaidExpansion: true, published: null })).toBe(false)
  })
})

describe('statesWithoutExpansionText', () => {
  it('counts the states without expansion, in a sentence', () => {
    expect(statesWithoutExpansionText(1)).toBe('1 state has not adopted Medicaid expansion.')
    expect(statesWithoutExpansionText(9)).toBe('9 states have not adopted Medicaid expansion.')
  })
})

describe('stateStatusText', () => {
  it('says no Medicaid expansion only for a state without expansion and without a list', () => {
    const base = { status: 'none', medicaidExpansion: false, published: null } as const
    expect(stateStatusText(base)).toBe('No Medicaid expansion')
    expect(NO_EXPANSION_MARKER).toBe('No Medicaid expansion')
    expect(stateStatusText({ ...base, medicaidExpansion: true })).toBe('No list yet')
    expect(stateStatusText({ ...base, status: 'published', published: {} })).toBe(
      'List on this site',
    )
  })
})

describe('stateCountsText', () => {
  it('adds the states without expansion, list or not, only when there are any', () => {
    const listed = { medicaidExpansion: true, published: {} }
    const none = { medicaidExpansion: true, published: null }
    const notNeeded = { medicaidExpansion: false, published: null }
    const own = { medicaidExpansion: false, published: {} }
    expect(stateCountsText([listed, none])).toBe(
      '1 of the 50 states and DC have a list on this site.',
    )
    expect(stateCountsText([listed, own, notNeeded, notNeeded])).toBe(
      '2 of the 50 states and DC have a list on this site. 3 states have not adopted Medicaid ' +
        'expansion.',
    )
  })
})

describe('stateExpansionSentences', () => {
  it('names the state in the note', () => {
    expect(stateExpansionSentences('Texas', { medicaidExpansion: false, published: null })).toEqual(
      [
        'Texas has not adopted Medicaid expansion, so it does not need to exempt medically frail members.',
      ],
    )
    expect(stateExpansionSentences('Georgia', { medicaidExpansion: false, published: {} })).toEqual(
      ['Georgia has not adopted Medicaid expansion. This list is from the state’s own program.'],
    )
    expect(stateExpansionSentences('Ohio', { medicaidExpansion: true, published: null })).toEqual(
      [],
    )
  })
})

describe('stateMetaDescription', () => {
  it('describes a state without expansion and without a list by the expansion sentences', () => {
    const tx = {
      id: 'TX',
      slug: 'tx',
      name: 'Texas',
      fips: '48',
      status: 'none',
      medicaidExpansion: false,
      published: null,
    } as const
    expect(stateMetaDescription(tx)).toBe(
      'Texas has not adopted Medicaid expansion, so it does not need to exempt medically frail ' +
        'members.',
    )
    expect(stateMetaDescription({ ...tx, medicaidExpansion: true })).toBe(
      'This site knows of no published medical frailty code list for Texas.',
    )
  })
})

describe('stateOptionText', () => {
  it('adds the expansion fact to a state picker option, list or not', () => {
    expect(stateOptionText({ name: 'Texas', medicaidExpansion: false })).toBe(
      'Texas (no Medicaid expansion)',
    )
    expect(stateOptionText({ name: 'Ohio', medicaidExpansion: true })).toBe('Ohio')
  })
})

describe('listedWithoutExpansionText', () => {
  it('names the listing states without expansion, or says nothing', () => {
    expect(listedWithoutExpansionText([])).toBeNull()
    expect(listedWithoutExpansionText(['Georgia'])).toBe(
      'Georgia has not adopted Medicaid expansion; its list is from the state’s own program.',
    )
    expect(listedWithoutExpansionText(['Georgia', 'Texas'])).toBe(
      'Georgia, Texas have not adopted Medicaid expansion; their lists are from the states’ own programs.',
    )
  })
})
