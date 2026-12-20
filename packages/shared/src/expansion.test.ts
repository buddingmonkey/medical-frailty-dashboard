import { describe, expect, it } from 'vitest'

import {
  expansionNote,
  listedWithoutExpansionText,
  NO_EXPANSION_MARKER,
  NO_EXPANSION_OWN_PROGRAM_TEXT,
  NO_EXPANSION_TEXT,
  expansionMarkerText,
  PARTIAL_EXPANSION_MARKER,
  PARTIAL_EXPANSION_TEXT,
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
    expect(expansionNote({ medicaidExpansion: 'full', hasList: false })).toBeNull()
    expect(expansionNote({ medicaidExpansion: 'full', hasList: true })).toBeNull()
  })

  it('says a state without expansion and without a list does not need one', () => {
    expect(expansionNote({ medicaidExpansion: 'none', hasList: false })).toBe(NO_EXPANSION_TEXT)
    expect(NO_EXPANSION_TEXT).toBe(
      'Has not adopted Medicaid expansion, so it does not need to exempt medically frail members.',
    )
  })

  it('says a published list wins: it is from the state’s own program', () => {
    expect(expansionNote({ medicaidExpansion: 'none', hasList: true })).toBe(
      NO_EXPANSION_OWN_PROGRAM_TEXT,
    )
    expect(NO_EXPANSION_OWN_PROGRAM_TEXT).toBe(
      'Has not adopted Medicaid expansion. This list is from the state’s own program.',
    )
  })
})

describe('partial expansion', () => {
  it('has a marker and one note, list or not', () => {
    expect(PARTIAL_EXPANSION_MARKER).toBe('Partial Medicaid expansion')
    expect(PARTIAL_EXPANSION_TEXT).toBe(
      'Covers some adults through a Medicaid waiver instead of full expansion. The work ' +
        'requirement can apply to waiver coverage.',
    )
    expect(expansionNote({ medicaidExpansion: 'partial', hasList: false })).toBe(
      PARTIAL_EXPANSION_TEXT,
    )
    expect(expansionNote({ medicaidExpansion: 'partial', hasList: true })).toBe(
      PARTIAL_EXPANSION_TEXT,
    )
  })

  it('needs a list like a full-expansion state', () => {
    expect(noExpansionNoList({ medicaidExpansion: 'partial', published: null })).toBe(false)
    expect(stateStatusText({ status: 'none', medicaidExpansion: 'partial', published: null })).toBe(
      'No list yet',
    )
  })

  it('names the state in the note, and in a picker', () => {
    expect(
      stateExpansionSentences('Wisconsin', { medicaidExpansion: 'partial', published: null }),
    ).toEqual([
      'Wisconsin covers some adults through a Medicaid waiver instead of full expansion. The ' +
        'work requirement can apply to waiver coverage.',
    ])
    expect(stateOptionText({ name: 'Wisconsin', medicaidExpansion: 'partial' })).toBe(
      'Wisconsin (partial Medicaid expansion)',
    )
  })

  it('is described like a state without a list in meta', () => {
    expect(
      stateMetaDescription({
        id: 'WI',
        slug: 'wi',
        name: 'Wisconsin',
        fips: '55',
        status: 'none',
        medicaidExpansion: 'partial',
        published: null,
      }),
    ).toBe('This site knows of no published medical frailty code list for Wisconsin.')
  })
})

describe('expansionMarkerText', () => {
  it('labels partial and no expansion, and nothing for full', () => {
    expect(expansionMarkerText('full')).toBeNull()
    expect(expansionMarkerText('partial')).toBe('Partial Medicaid expansion')
    expect(expansionMarkerText('none')).toBe('No Medicaid expansion')
  })
})

describe('noExpansionNoList', () => {
  it('is true only without expansion and without a published list', () => {
    expect(noExpansionNoList({ medicaidExpansion: 'none', published: null })).toBe(true)
    expect(noExpansionNoList({ medicaidExpansion: 'none', published: {} })).toBe(false)
    expect(noExpansionNoList({ medicaidExpansion: 'full', published: null })).toBe(false)
  })
})

describe('statesWithoutExpansionText', () => {
  it('counts the states without expansion, in a sentence', () => {
    expect(statesWithoutExpansionText(1, 0)).toBe('1 state has not adopted Medicaid expansion.')
    expect(statesWithoutExpansionText(9, 0)).toBe('9 states have not adopted Medicaid expansion.')
  })

  it('adds the partial expansions to the same sentence, only when there are any', () => {
    expect(statesWithoutExpansionText(8, 2)).toBe(
      '8 states have not adopted Medicaid expansion, and 2 have a partial expansion through a ' +
        'waiver.',
    )
    expect(statesWithoutExpansionText(8, 1)).toBe(
      '8 states have not adopted Medicaid expansion, and 1 has a partial expansion through a ' +
        'waiver.',
    )
    expect(statesWithoutExpansionText(0, 2)).toBe(
      '2 states have a partial Medicaid expansion through a waiver.',
    )
    expect(statesWithoutExpansionText(0, 1)).toBe(
      '1 state has a partial Medicaid expansion through a waiver.',
    )
    expect(statesWithoutExpansionText(0, 0)).toBeNull()
  })
})

describe('stateStatusText', () => {
  it('says no Medicaid expansion only for a state without expansion and without a list', () => {
    const base = { status: 'none', medicaidExpansion: 'none', published: null } as const
    expect(stateStatusText(base)).toBe('No Medicaid expansion')
    expect(NO_EXPANSION_MARKER).toBe('No Medicaid expansion')
    expect(stateStatusText({ ...base, medicaidExpansion: 'full' })).toBe('No list yet')
    expect(stateStatusText({ ...base, status: 'published', published: {} })).toBe(
      'List on this site',
    )
  })
})

describe('stateCountsText', () => {
  it('adds the states without expansion, list or not, only when there are any', () => {
    const listed = { medicaidExpansion: 'full', published: {} } as const
    const none = { medicaidExpansion: 'full', published: null } as const
    const notNeeded = { medicaidExpansion: 'none', published: null } as const
    const own = { medicaidExpansion: 'none', published: {} } as const
    expect(stateCountsText([listed, none])).toBe(
      '1 of the 50 states and DC have a list on this site.',
    )
    expect(stateCountsText([listed, own, notNeeded, notNeeded])).toBe(
      '2 of the 50 states and DC have a list on this site. 3 states have not adopted Medicaid ' +
        'expansion.',
    )
    const partial = { medicaidExpansion: 'partial', published: null } as const
    expect(stateCountsText([listed, own, notNeeded, partial, { ...partial, published: {} }])).toBe(
      '3 of the 50 states and DC have a list on this site. 2 states have not adopted Medicaid ' +
        'expansion, and 2 have a partial expansion through a waiver.',
    )
  })
})

describe('stateExpansionSentences', () => {
  it('names the state in the note', () => {
    expect(
      stateExpansionSentences('Texas', { medicaidExpansion: 'none', published: null }),
    ).toEqual([
      'Texas has not adopted Medicaid expansion, so it does not need to exempt medically frail members.',
    ])
    expect(
      stateExpansionSentences('Georgia', { medicaidExpansion: 'none', published: {} }),
    ).toEqual([
      'Georgia has not adopted Medicaid expansion. This list is from the state’s own program.',
    ])
    expect(stateExpansionSentences('Ohio', { medicaidExpansion: 'full', published: null })).toEqual(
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
      medicaidExpansion: 'none',
      published: null,
    } as const
    expect(stateMetaDescription(tx)).toBe(
      'Texas has not adopted Medicaid expansion, so it does not need to exempt medically frail ' +
        'members.',
    )
    expect(stateMetaDescription({ ...tx, medicaidExpansion: 'full' })).toBe(
      'This site knows of no published medical frailty code list for Texas.',
    )
  })
})

describe('stateOptionText', () => {
  it('adds the expansion fact to a state picker option, list or not', () => {
    expect(stateOptionText({ name: 'Texas', medicaidExpansion: 'none' })).toBe(
      'Texas (no Medicaid expansion)',
    )
    expect(stateOptionText({ name: 'Ohio', medicaidExpansion: 'full' })).toBe('Ohio')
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
