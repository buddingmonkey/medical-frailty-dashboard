import { describe, expect, it } from 'vitest'

import type { MappedRow } from './ingest'
import {
  buildReview,
  codeSystemFromText,
  guessUndottedIcd,
  padShortNdc,
  referenceLookupCodes,
  type ReviewEdits,
  reviewKeys,
} from './review'

const row = (rawCode: string, extra: Partial<MappedRow> = {}): MappedRow => ({
  locator: `row ${rawCode}`,
  rawCode,
  codeSystemHint: '',
  description: 'A condition',
  category: 'SMI',
  subcategory: '',
  tier: '',
  qualification: 'standalone',
  qualificationBasis: 'published',
  qualificationValue: '',
  included: true,
  notes: '',
  stateFederal: '',
  ...extra,
})

const review = (rows: MappedRow[], edits: ReviewEdits = {}, undottedIcd = false) =>
  buildReview(rows, edits, { undottedIcd })

describe('padShortNdc', () => {
  it('pads a digits-only NDC shorter than 11 digits with leading zeros (NV)', () => {
    expect(padShortNdc('54017713')).toBe('00054017713')
    expect(padShortNdc(' 121101830 ')).toBe('00121101830')
  })

  it('leaves 11 digits, hyphens, letters and longer numbers alone', () => {
    expect(padShortNdc('00054017713')).toBeNull()
    expect(padShortNdc('0054-4017-13')).toBeNull()
    expect(padShortNdc('Oud #4')).toBeNull()
    expect(padShortNdc('123456789012')).toBeNull()
    expect(padShortNdc('')).toBeNull()
  })
})

describe('codeSystemFromText', () => {
  it.each([
    ['ICD-10', 'icd10cm'],
    ['ICD-10-CM', 'icd10cm'],
    ['icd 10', 'icd10cm'],
    ['ICD-10-PCS', 'icd10pcs'],
    ['CPT', 'cpt'],
    ['CPT-4', 'cpt'],
    ['HCPCS', 'hcpcs'],
    ['HCPCS Level II', 'hcpcs'],
    ['Revenue Code', 'revenue'],
    ['NDC', 'ndc'],
    ['Drug class', 'drug_class'],
    ['DRG', 'drg'],
    ['DRG Code', 'drg'], // NH: the code column's header names the system
    ['MS-DRG', 'drg'],
    ['Diagnosis Related Groups', 'drg'],
    ['diagnosis-related group', 'drg'],
    // 2026-12-16 batch: the values in each state's code-system column
    ['SNOMED', 'snomed'], // NC
    ['SNOMED CT', 'snomed'],
    ['ICD10PCS', 'icd10pcs'],
    ['PCS', 'icd10pcs'],
    ['POS', 'pos'], // UT, MN
    ['Place of Service', 'pos'],
    ['TOB', 'tob'], // UT
    ['Type of Bill', 'tob'],
    ['Bill Type', 'tob'],
    ['LOINC', 'loinc'], // NC
    ['MedID', 'medid'],
    ['FDB MedID', 'medid'],
    ['First Databank MedID Drug Concept Code', 'medid'], // NV
    ['First Databank HIC3 Therapeutic Class Code', 'drug_class'], // NV
    ['RevenueCd', 'revenue'], // UT
    ['UB-04/Revenue', 'revenue'], // MN
    ['UB-04 Revenue Code', 'revenue'], // NV
    ['REV', 'revenue'], // NC
    ['CPT (HCPCS Level I)', 'cpt'], // NV
    ['ICD-10-CM Diagnosis Code', 'icd10cm'], // NV
    ['ICD-10-CM Diagnosis Code / Range', 'icd10cm'], // NV
    ['National Drug Code (NDC)', 'ndc'], // NV
  ])('reads “%s” as %s', (text, system) => {
    expect(codeSystemFromText(text)).toEqual({ system, known: true })
  })

  it('leaves a blank or combined column to inference', () => {
    expect(codeSystemFromText('')).toEqual({ system: null, known: true })
    expect(codeSystemFromText('CPT/HCPCS')).toEqual({ system: null, known: true })
  })

  it('says when it does not know the text', () => {
    expect(codeSystemFromText('Procedure')).toEqual({ system: null, known: false })
  })
})

describe('guessUndottedIcd', () => {
  it('is true when undotted ICD shapes outnumber dotted codes (NE)', () => {
    expect(guessUndottedIcd([row('A0103'), row('E09349'), row('A15.x'), row('33230')])).toBe(true)
  })

  it('is false for dotted lists (GA, LA, MT)', () => {
    expect(guessUndottedIcd([row('F20.0'), row('F01'), row('J1630'), row('C34.x')])).toBe(false)
  })
})

describe('reviewKeys', () => {
  it('uses the locator, with a suffix when a locator repeats', () => {
    expect(reviewKeys([row('A', { locator: 'p1' }), row('B', { locator: 'p1' })])).toEqual([
      'p1',
      'p1 #2',
    ])
  })
})

describe('buildReview', () => {
  it('marks a clean row ready and keeps its parsed code', () => {
    const { rows, summary } = review([row('F20.0')])
    expect(rows[0]?.status).toBe('ready')
    expect(rows[0]?.codes).toMatchObject([
      { codeSystem: 'icd10cm', codeNorm: 'F200', matchKind: 'exact' },
    ])
    expect(summary).toEqual({ total: 1, ready: 1, needsReview: 0, problems: 0, dropped: 0 })
  })

  it('reports a code it cannot read as a problem (LA “SMI” in the code column)', () => {
    const [r] = review([row('SMI')]).rows
    expect(r?.status).toBe('problem')
    expect(r?.problems[0]?.problem).toBe('unrecognized')
  })

  it('reports a truncated range (MT `L89.500-L89...`)', () => {
    const [r] = review([row('L89.500-L89...')]).rows
    expect(r?.problems[0]?.problem).toBe('truncated_range')
  })

  it('uses the source’s code-system column (LA revenue codes)', () => {
    const [r] = review([row('912', { codeSystemHint: 'Revenue Code' })]).rows
    expect(r?.codes[0]).toMatchObject({ codeSystem: 'revenue', codeNorm: '0912' })
    expect(r?.notes).toEqual([])
  })

  it('notes code-system text it does not know, and infers instead', () => {
    const [r] = review([row('99213', { codeSystemHint: 'Procedure' })]).rows
    expect(r?.codes[0]?.codeSystem).toBe('cpt')
    expect(r?.notes).toContain('unknown_system_text')
    expect(r?.status).toBe('ready')
  })

  it('asks about a bare 3-character category until the scope is chosen', () => {
    const rows = [row('F20')]
    const before = review(rows).rows[0]
    expect(before?.status).toBe('needs_review')
    expect(before?.openFlags).toEqual(['category_scope'])
    expect(before?.codes[0]?.includesChildren).toBeNull()

    const after = review(rows, { 'row F20': { includesChildren: 1 } }).rows[0]
    expect(after?.status).toBe('ready')
    expect(after?.openFlags).toEqual([])
    expect(after?.codes[0]?.includesChildren).toBe(1)
  })

  it('asks about letter + 4 digits in an undotted source until the system is set (NE)', () => {
    const rows = [row('A0103')]
    expect(review(rows, {}, true).rows[0]?.openFlags).toEqual(['system_ambiguous'])
    const set = review(rows, { 'row A0103': { codeSystem: 'icd10cm' } }, true).rows[0]
    expect(set?.status).toBe('ready')
    expect(set?.codes[0]?.codeSystem).toBe('icd10cm')
  })

  it('needs an accept for a mixed wildcard range and a description with a line break', () => {
    const rows = [row('M30-M31.*'), row('F20.0', { description: 'Schizo-\nphrenia' })]
    const before = review(rows).rows
    expect(before.map((r) => r.openFlags)).toEqual([
      ['mixed_wildcard_range'],
      ['multiline_description'],
    ])
    const after = review(rows, {
      'row M30-M31.*': { accepted: ['mixed_wildcard_range'] },
      'row F20.0': { accepted: ['multiline_description'] },
    }).rows
    expect(after.map((r) => r.status)).toEqual(['ready', 'ready'])
    expect(after[0]?.acceptedFlags).toEqual(['mixed_wildcard_range'])
  })

  it('notes wildcards and duplicates without blocking', () => {
    const { rows } = review([
      row('C34.x'),
      row('F20.0', { locator: 'a' }),
      row('f20.0', { locator: 'b' }),
      row('F20.0', { locator: 'c', subcategory: 'Other' }),
    ])
    expect(rows.map((r) => r.notes)).toEqual([['wildcard'], [], ['duplicate'], []])
    expect(rows.every((r) => r.status === 'ready')).toBe(true)
  })

  it('applies cell edits and marks the row edited', () => {
    const [r] = review([row('L89.500-L89...')], {
      'row L89.500-L89...': { rawCode: 'L89.500-L89.509', description: 'Pressure ulcer' },
    }).rows
    expect(r?.status).toBe('ready')
    expect(r?.edited).toBe(true)
    expect(r?.row.description).toBe('Pressure ulcer')
    expect(r?.source.rawCode).toBe('L89.500-L89...')
  })

  it('drops a row: it does not count as a problem or as a duplicate source', () => {
    const { rows, summary } = review(
      [row('SMI'), row('F20.0', { locator: 'a' }), row('F20.0', { locator: 'b' })],
      { 'row SMI': { dropped: true }, a: { dropped: true } },
    )
    expect(rows.map((r) => r.status)).toEqual(['dropped', 'dropped', 'ready'])
    expect(rows[2]?.notes).toEqual([])
    expect(summary).toEqual({ total: 3, ready: 1, needsReview: 0, problems: 0, dropped: 2 })
  })

  it('splits a multi-code cell into several codes (NE “33230 and 33240”)', () => {
    const [r] = review([row('33230 and 33240')]).rows
    expect(r?.codes.map((c) => c.codeNorm)).toEqual(['33230', '33240'])
  })

  it('reads an 11-digit SNOMED CT code as SNOMED, not NDC, when the column says so (NC)', () => {
    const [r] = review([row('44054006123', { codeSystemHint: 'SNOMED' })]).rows
    expect(r?.status).toBe('ready')
    expect(r?.codes[0]).toMatchObject({ codeSystem: 'snomed', codeNorm: '44054006123' })
  })

  it('reads a CPT code in a “HCPCS” row as CPT, with no problem (UT)', () => {
    const [r] = review([row('90935', { codeSystemHint: 'HCPCS' })]).rows
    expect(r?.status).toBe('ready')
    expect(r?.problems).toEqual([])
    expect(r?.codes[0]).toMatchObject({ codeSystem: 'cpt', codeNorm: '90935' })
  })

  it('reads a “HCPCS” cell with CPT and HCPCS codes, and CPT ranges (UT, MN)', () => {
    const rows = review([
      row('90935, H0018', { codeSystemHint: 'HCPCS' }),
      row('99281-99285', { codeSystemHint: 'HCPCS ' }),
      row('H0019', { codeSystemHint: 'HCPCS' }),
    ]).rows
    expect(rows.map((r) => r.codes.map((c) => [c.codeSystem, c.codeNorm, c.matchKind]))).toEqual([
      [
        ['cpt', '90935', 'exact'],
        ['hcpcs', 'H0018', 'exact'],
      ],
      [['cpt', '99281', 'range']],
      [['hcpcs', 'H0019', 'exact']],
    ])
    expect(rows.every((r) => r.status === 'ready')).toBe(true)
  })

  it('reads a dotted ICD-10-CM code in a “HCPCS” or “CPT” row as ICD-10-CM, with no problem (NV)', () => {
    const rows = review(
      [
        row('S06.0X1A', { codeSystemHint: 'HCPCS' }),
        // Valid HCPCS once the dot is gone (E1010), so it used to read as HCPCS silently.
        row('E10.10', { codeSystemHint: 'HCPCS Level II' }),
        row('G93.40-G93.49', { codeSystemHint: 'HCPCS Level II' }),
        row('D89.81*', { codeSystemHint: 'HCPCS Level II' }),
        row('F20.81', { codeSystemHint: 'CPT' }),
      ],
      {},
      true,
    ).rows
    expect(rows.map((r) => [r.status, r.codes.map((c) => [c.codeSystem, c.codeNorm])])).toEqual([
      ['ready', [['icd10cm', 'S060X1A']]],
      ['ready', [['icd10cm', 'E1010']]],
      ['ready', [['icd10cm', 'G9340']]],
      ['ready', [['icd10cm', 'D8981']]],
      ['ready', [['icd10cm', 'F2081']]],
    ])
  })

  it('keeps the “HCPCS” reading for a code without a dot, or a cell that mixes the two', () => {
    const rows = review(
      [
        row('E1010', { codeSystemHint: 'HCPCS' }),
        row('E10.10, E1020', { codeSystemHint: 'HCPCS' }),
      ],
      {},
      true,
    ).rows
    expect(rows.map((r) => r.codes.map((c) => [c.codeSystem, c.codeNorm]))).toEqual([
      [['hcpcs', 'E1010']],
      [
        ['hcpcs', 'E1010'],
        ['hcpcs', 'E1020'],
      ],
    ])
  })

  describe('a code cell that holds the description too (MN)', () => {
    const cell = 'T40.0X1A        Poisoning by opium, accidental (unintentional), initial encounter'

    it('reads the code and moves the rest to an empty description, with a note', () => {
      const [r] = review([row(cell, { description: '' })]).rows
      expect(r?.status).toBe('ready')
      expect(r?.codes[0]).toMatchObject({ codeNorm: 'T400X1A', rawCode: 'T40.0X1A' })
      expect(r?.row.rawCode).toBe('T40.0X1A')
      expect(r?.row.description).toBe(
        'Poisoning by opium, accidental (unintentional), initial encounter',
      )
      expect(r?.source.rawCode).toBe(cell)
      expect(r?.notes).toContain('code_with_description')
    })

    it('splits on a tab too', () => {
      const [r] = review([row('R63.4\tAbnormal weight loss', { description: ' ' })]).rows
      expect(r?.row).toMatchObject({ rawCode: 'R63.4', description: 'Abnormal weight loss' })
    })

    it('leaves the cell alone when the description cell has text', () => {
      const [r] = review([row(cell, { description: 'poisoning' })]).rows
      expect(r?.status).toBe('problem')
      expect(r?.row.description).toBe('poisoning')
    })

    it('splits after one space, a dash or a parenthesis when the cell cannot be read (MN)', () => {
      const rows = review([
        row('R63.4 Abnormal weight loss', { description: '' }),
        row('I27.2x (Secondary Pulmonary Hypertension)', { description: '' }),
        row('G93.40–G93.49 – Encephalopathy due to infection', { description: '' }),
        row('U07.1 – COVID-19 (severe or complicated cases)', { description: '' }),
        row('054–055 (nervous system neoplasms)', { description: '', codeSystemHint: 'MS-DRG' }),
      ]).rows
      expect(rows.map((r) => [r.status, r.row.rawCode, r.row.description])).toEqual([
        ['ready', 'R63.4', 'Abnormal weight loss'],
        ['ready', 'I27.2x', 'Secondary Pulmonary Hypertension'],
        ['ready', 'G93.40–G93.49', 'Encephalopathy due to infection'],
        ['ready', 'U07.1', 'COVID-19 (severe or complicated cases)'],
        ['ready', '054–055', 'nervous system neoplasms'],
      ])
      expect(rows.every((r) => r.notes.includes('code_with_description'))).toBe(true)
      expect(rows[4]?.codes[0]).toMatchObject({ codeSystem: 'drg', matchKind: 'range' })
    })

    it('adds the words after the code to a description that has text (MN)', () => {
      const [r] = review([
        row('77261–77263 (planning)', { description: 'Radiation Oncology', codeSystemHint: 'CPT' }),
      ]).rows
      expect(r?.status).toBe('ready')
      expect(r?.row).toMatchObject({
        rawCode: '77261–77263',
        description: 'Radiation Oncology (planning)',
      })
    })

    it('removes a dash after the code, and keeps the description (MN)', () => {
      const rows = review([
        row('0912 -', { description: 'Partial hospitalization', codeSystemHint: 'Revenue' }),
        row('0905 –', { description: 'Intensive outpatient', codeSystemHint: 'Revenue' }),
      ]).rows
      expect(rows.map((r) => [r.status, r.row.rawCode, r.row.description])).toEqual([
        ['ready', '0912', 'Partial hospitalization'],
        ['ready', '0905', 'Intensive outpatient'],
      ])
      expect(rows.every((r) => r.notes.includes('trailing_dash'))).toBe(true)
    })

    it('never splits a cell that reads, or text that holds another code', () => {
      const rows = review([
        row('F20 and F21', { description: '' }),
        row('F20 (excluding F20.81)', { description: '' }),
        row('B4034-4036, B4148', { description: 'Enteral kits', codeSystemHint: 'HCPCS' }),
        row('F20 -', { description: 'x', codeSystemHint: 'HCPCS' }),
      ]).rows
      expect(rows.map((r) => r.row.rawCode)).toEqual([
        'F20 and F21',
        'F20 (excluding F20.81)',
        'B4034-4036, B4148',
        'F20 -',
      ])
      expect(rows[0]?.codes).toHaveLength(2)
      expect(rows.slice(1).every((r) => r.status === 'problem')).toBe(true)
    })

    it('leaves a list of codes, and text that does not start with a code, alone', () => {
      const rows = review([
        row('F20.0   F20.1', { description: '' }),
        row('Opioid  poisoning', { description: '' }),
      ]).rows
      expect(rows[0]?.codes.map((c) => c.codeNorm)).toEqual([])
      expect(rows.map((r) => r.row.description)).toEqual(['', ''])
    })
  })

  describe('the state’s own federal category (Indiana)', () => {
    it('reads it from the cell; an empty cell is none', () => {
      const result = review([
        row('F20.0', {
          stateFederal:
            'Physical, intellectual or developmental disability; Serious or complex medical condition',
        }),
        row('F20.1'),
      ])
      expect(result.rows.map((r) => [r.stateFederalCategories, r.status])).toEqual([
        [['physical_idd_adl', 'serious_complex_medical'], 'ready'],
        [[], 'ready'],
      ])
    })

    it('flags text it does not know, and accepting ignores the state’s federal category', () => {
      const rows = [row('F20.0', { stateFederal: 'Frailty; Substance use disorder' })]
      const flagged = review(rows).rows[0]
      expect(flagged?.openFlags).toEqual(['state_federal_unknown'])
      expect(flagged?.status).toBe('needs_review')
      expect(flagged?.stateFederalCategories).toEqual([])

      const accepted = review(rows, { 'row F20.0': { accepted: ['state_federal_unknown'] } })
        .rows[0]
      expect(accepted?.status).toBe('ready')
      expect(accepted?.stateFederalCategories).toEqual([])
    })

    it('can be edited, which clears the flag', () => {
      const rows = [row('F20.0', { stateFederal: 'Frailty' })]
      const edited = review(rows, { 'row F20.0': { stateFederal: 'Substance use disorder' } })
        .rows[0]
      expect(edited?.openFlags).toEqual([])
      expect(edited?.stateFederalCategories).toEqual(['sud'])
      expect(edited?.edited).toBe(true)
    })
  })

  it('ignores accepted flags the row no longer has', () => {
    const [r] = review([row('F20.0')], {
      'row F20.0': { accepted: ['multiline_description'] },
    }).rows
    expect(r?.acceptedFlags).toEqual([])
  })

  describe('with the CMS code lists', () => {
    const reference = new Map([
      ['A0103', ['icd10cm' as const]],
      ['T2042', ['hcpcs' as const]],
      ['H2G', []],
      ['F200', ['icd10cm' as const]],
    ])
    const withRef = (rows: MappedRow[], edits: ReviewEdits = {}) =>
      buildReview(rows, edits, { undottedIcd: true, reference })

    it('settles “ICD-10-CM or HCPCS?” when only one list has the code (NE)', () => {
      const rows = withRef([row('A0103'), row('T2042')]).rows
      expect(rows.map((r) => r.codes[0]?.codeSystem)).toEqual(['icd10cm', 'hcpcs'])
      expect(rows.map((r) => r.status)).toEqual(['ready', 'ready'])
      expect(rows.map((r) => r.notes)).toEqual([
        ['system_from_reference'],
        ['system_from_reference'],
      ])
    })

    it('still asks when neither list (or both) has the code', () => {
      expect(withRef([row('B0000')]).rows[0]?.openFlags).toEqual(['system_ambiguous'])
    })

    it('notes an ICD-10-CM or HCPCS code CMS does not list (LA drug class H2G)', () => {
      const rows = withRef([row('H2G'), row('F20.0'), row('A15.x')]).rows
      expect(rows.map((r) => r.notes.includes('not_in_reference'))).toEqual([true, false, false])
    })

    it('never notes or looks up an MS-DRG: the CMS lists here hold only ICD-10-CM and HCPCS', () => {
      const drg = row('001', { codeSystemHint: 'DRG' })
      // Even with a lookup result that would flag it if DRG were a CMS list here.
      const reference = new Map([['001', ['hcpcs' as const]]])
      const result = buildReview([drg], {}, { undottedIcd: false, reference })
      expect(result.rows[0]).toMatchObject({ status: 'ready', notes: [] })
      expect(result.rows[0]?.codes[0]).toMatchObject({ codeSystem: 'drg', codeNorm: '001' })
      expect(referenceLookupCodes(result)).toEqual([])
    })

    it('does not note codes it has not looked up yet', () => {
      expect(withRef([row('F31.0')]).rows[0]?.notes).toEqual([])
    })

    it('lists the exact codes to look up', () => {
      const result = buildReview(
        [row('A0103'), row('F20.0'), row('C34.x'), row('99213')],
        {},
        {
          undottedIcd: true,
        },
      )
      // CPT is not in ref_codes; wildcards are prefixes, not codes.
      expect(referenceLookupCodes(result)).toEqual(['A0103', 'F200'])
    })

    it('reads CT NDCs from the code-system column; CMS lists never hold them', () => {
      const ndc = { codeSystemHint: 'NDC', description: 'BUPRENORPHINE HCL' }
      const result = withRef([row('00054017613', ndc), row('0054-0176-13', ndc)])
      expect(result.rows.map((r) => [r.status, r.codes[0]?.codeNorm, r.notes])).toEqual([
        ['ready', '00054017613', []],
        ['ready', '00054017613', ['duplicate']],
      ])
      expect(referenceLookupCodes(result)).toEqual([])
    })

    it('stops an NDC that lost its leading zeros for manual entry', () => {
      const [r] = withRef([row('54017613', { codeSystemHint: 'NDC' })]).rows
      expect(r?.status).toBe('problem')
      expect(r?.problems[0]?.problem).toBe('ndc_unclear')
    })
  })
})
