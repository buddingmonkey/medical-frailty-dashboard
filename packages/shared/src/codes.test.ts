// Table-driven tests: one row per code pattern seen in the state files (docs/sources.md).
// Every bug in parsing or normalization gets a row here (docs/testing.md).
import { describe, expect, it } from 'vitest'

import {
  codeUrlPath,
  entryCovers,
  formatCode,
  inferCodeSystem,
  normalizeCode,
  parseCodeCell,
  parseCodeUrl,
  splitCodeList,
  type CodeProblemKind,
  type ParseOptions,
  type ParsedCode,
} from './codes'

type Expected = Partial<Omit<ParsedCode, 'rawCode'>>

/** Shorthand: the single code a cell parses to. */
function one(raw: string, options?: ParseOptions): ParsedCode {
  const { codes, problems } = parseCodeCell(raw, options)
  expect(problems).toEqual([])
  expect(codes).toHaveLength(1)
  const [code] = codes
  if (!code) throw new Error('no code')
  return code
}

describe('normalizeCode', () => {
  it.each([
    ['F20.0', 'F200'],
    ['f20.0 ', 'F200'],
    ['F200', 'F200'],
    [' a01.03', 'A0103'],
  ])('%j -> %s', (raw, norm) => {
    expect(normalizeCode(raw)).toBe(norm)
  })
})

describe('splitCodeList', () => {
  it.each([
    ['33230 and 33240', ['33230', '33240']], // NE
    ['E1037-E1224 and E1229-E1295', ['E1037-E1224', 'E1229-E1295']], // NE multi-range
    ['T2042, X2042,\nT2043', ['T2042', 'X2042', 'T2043']], // NE comma list across lines
    ['32851–32854', ['32851–32854']], // NE en-dash range stays whole
    ['F41.*-F42.*', ['F41.*-F42.*']], // LA
    ['J7500 - J7599', ['J7500 - J7599']],
    ['F20.0; F20.1', ['F20.0', 'F20.1']],
    ['  ', []],
  ])('%j', (raw, parts) => {
    expect(splitCodeList(raw)).toEqual(parts)
  })
})

describe('inferCodeSystem', () => {
  it.each([
    ['F20.0', 'icd10cm'],
    ['F20', 'icd10cm'], // 3-character category
    ['C7A.010', 'icd10cm'], // GA: letter in 3rd place
    ['S14.111A', 'icd10cm'], // GA: 7th character
    ['28400', 'cpt'], // 5 digits
    ['0001F', 'cpt'], // CPT Category II
    ['0042T', 'cpt'], // CPT Category III
    ['0001U', 'cpt'], // PLA code
    ['G0410', 'hcpcs'], // LA service code, undotted letter + 4 digits
    ['J1630', 'hcpcs'], // LA pharmacy row that is a HCPCS drug code
    ['912', 'revenue'], // LA 3-digit revenue code
    ['1002', 'revenue'], // LA 4-digit revenue code
    ['F200', 'icd10cm'], // undotted, 4 chars: no other system has this shape
    ['S72001A', 'icd10cm'], // undotted 7 chars
    ['QA0.0101', 'icd10cm'], // FY2027: letter in 2nd place (only QA so far)
    ['QA00101', 'icd10cm'],
    ['00054017613', 'ndc'], // CT: 11 digits, no other system has this shape
    [' 72888018230 ', 'ndc'],
  ])('%s -> %s', (raw, system) => {
    expect(inferCodeSystem(raw)).toEqual({ system, ambiguous: false })
  })

  it('treats letter + 4 digits as HCPCS, or as ambiguous in a source that drops ICD dots', () => {
    expect(inferCodeSystem('A0103')).toEqual({ system: 'hcpcs', ambiguous: false })
    expect(inferCodeSystem('A0103', { undottedIcd: true })).toEqual({
      system: 'icd10cm',
      ambiguous: true,
    })
  })

  it('returns null for shapes no system has', () => {
    expect(inferCodeSystem('ZAF')).toEqual({ system: null, ambiguous: false })
    expect(inferCodeSystem('Infections')).toEqual({ system: null, ambiguous: false })
  })

  it('never infers MS-DRG: a bare 3-digit code stays a revenue code', () => {
    expect(inferCodeSystem('001')).toEqual({ system: 'revenue', ambiguous: false })
  })

  it('never infers NDC from a hyphenated or shorter form', () => {
    expect(inferCodeSystem('0054-0176-13')).toEqual({ system: null, ambiguous: false })
    expect(inferCodeSystem('0054017613')).toEqual({ system: null, ambiguous: false })
  })
})

describe('parseCodeCell: single codes', () => {
  it.each<[string, ParseOptions | undefined, Expected]>([
    // Exact ICD-10-CM codes, dotted and undotted
    [
      'F20.0',
      undefined,
      { codeSystem: 'icd10cm', codeNorm: 'F200', matchKind: 'exact', includesChildren: 0 },
    ],
    ['F10.26', undefined, { codeNorm: 'F1026', includesChildren: 0 }], // GA
    ['A0103', { system: 'icd10cm' }, { codeSystem: 'icd10cm', codeNorm: 'A0103' }], // NE, no dots
    ['F03.A2', undefined, { codeNorm: 'F03A2' }], // GA: letter after the dot
    ['C96.Z', undefined, { codeNorm: 'C96Z' }], // GA
    ['QA0.0101', undefined, { codeSystem: 'icd10cm', codeNorm: 'QA00101' }], // FY2027
    ['QA0.*', undefined, { codeNorm: 'QA0', matchKind: 'prefix' }],
    ['M35.0B', undefined, { codeNorm: 'M350B' }], // GA
    // Placeholder X followed by more characters is an exact code, not a wildcard
    ['W01.0XXA', undefined, { codeNorm: 'W010XXA', matchKind: 'exact' }],
    ['S06.2X0A', undefined, { codeNorm: 'S062X0A', matchKind: 'exact' }], // GA
    ['T84.50XA', undefined, { codeNorm: 'T8450XA', matchKind: 'exact' }], // GA
    ['H54.2X11', undefined, { codeNorm: 'H542X11', matchKind: 'exact' }], // LA
    // Wildcards
    ['C34.x', undefined, { codeNorm: 'C34', matchKind: 'prefix', includesChildren: 1 }], // MT
    ['K70.X', undefined, { codeNorm: 'K70', matchKind: 'prefix' }], // MT
    ['Q90.x', undefined, { codeNorm: 'Q90', matchKind: 'prefix' }], // MT
    ['D57.0X', undefined, { codeNorm: 'D570', matchKind: 'prefix' }], // MT: trailing X after digits
    ['A15.x', { system: 'icd10cm' }, { codeNorm: 'A15', matchKind: 'prefix' }], // NE
    ['Z89.*', undefined, { codeNorm: 'Z89', matchKind: 'prefix' }], // LA asterisk
    ['I63.*', undefined, { codeNorm: 'I63', matchKind: 'prefix' }], // LA
    ['S06.2*', undefined, { codeNorm: 'S062', matchKind: 'prefix' }], // LA
    ['D89.81*', undefined, { codeNorm: 'D8981', matchKind: 'prefix' }], // LA
    // Other code systems
    ['28400', undefined, { codeSystem: 'cpt', codeNorm: '28400', includesChildren: 0 }],
    ['G0410', undefined, { codeSystem: 'hcpcs', codeNorm: 'G0410' }],
    ['912', undefined, { codeSystem: 'revenue', codeNorm: '0912' }], // LA: pad to 4 digits
    ['0100', undefined, { codeSystem: 'revenue', codeNorm: '0100' }],
    ['H2G', { system: 'drug_class' }, { codeSystem: 'drug_class', codeNorm: 'H2G' }], // LA pharmacy
    ['ZAF', { system: 'drug_class' }, { codeSystem: 'drug_class', codeNorm: 'ZAF' }],
    // NH "DRG Codes" sheet: the system comes from the sheet, never from the shape
    ['001', { system: 'drg' }, { codeSystem: 'drg', codeNorm: '001', includesChildren: 0 }],
    ['999', { system: 'drg' }, { codeSystem: 'drg', codeNorm: '999' }],
    ['1', { system: 'drg' }, { codeSystem: 'drg', codeNorm: '001' }], // numeric cell lost its zeros
    ['01', { system: 'drg' }, { codeSystem: 'drg', codeNorm: '001' }],
    ['001', undefined, { codeSystem: 'revenue', codeNorm: '0001' }], // no system: still revenue
  ])('%s', (raw, options, expected) => {
    expect(one(raw, options)).toMatchObject({ rawCode: raw, flags: [], ...expected })
  })

  it('flags a 3-character category: does the state mean the whole category?', () => {
    expect(one('F20')).toMatchObject({
      codeNorm: 'F20',
      matchKind: 'exact',
      includesChildren: null,
      flags: ['category_scope'],
    })
  })

  it('flags an undotted letter + 4 digits in a source that drops ICD dots', () => {
    expect(one('A0103', { undottedIcd: true })).toMatchObject({
      codeSystem: 'icd10cm',
      flags: ['system_ambiguous'],
    })
  })

  it('maps the same code written with and without dots to one code_norm (NE vs LA)', () => {
    expect(one('A0103', { system: 'icd10cm' }).codeNorm).toBe(one('A01.03').codeNorm)
  })
})

describe('parseCodeCell: ranges', () => {
  it.each<[string, ParseOptions | undefined, Expected]>([
    [
      '32851–32854',
      undefined,
      { codeSystem: 'cpt', codeNorm: '32851', rangeEndNorm: '32854', includesChildren: 0 },
    ], // NE en-dash
    ['J7500-J7599', undefined, { codeSystem: 'hcpcs', codeNorm: 'J7500', rangeEndNorm: 'J7599' }], // LA
    ['J7500 - J7599', undefined, { codeNorm: 'J7500', rangeEndNorm: 'J7599' }],
    [
      'E08.621-E08.622',
      undefined,
      { codeSystem: 'icd10cm', codeNorm: 'E08621', rangeEndNorm: 'E08622', includesChildren: 0 },
    ], // LA
    ['F41.*-F42.*', undefined, { codeNorm: 'F41', rangeEndNorm: 'F42', includesChildren: 1 }], // LA wildcard range
  ])('%s', (raw, options, expected) => {
    expect(one(raw, options)).toMatchObject({
      rawCode: raw,
      matchKind: 'range',
      flags: [],
      ...expected,
    })
  })

  it('flags a range of bare categories: whole categories or just those codes?', () => {
    expect(one('D80-D83')).toMatchObject({
      codeNorm: 'D80',
      rangeEndNorm: 'D83',
      matchKind: 'range',
      includesChildren: null,
      flags: ['category_scope'],
    })
  })

  it('reads a wildcard on one end as whole categories, with a warning', () => {
    expect(one('M30-M31.*')).toMatchObject({
      codeNorm: 'M30',
      rangeEndNorm: 'M31',
      includesChildren: 1,
      flags: ['mixed_wildcard_range'],
    })
  })

  it('splits a cell into several entries (NE)', () => {
    const { codes, problems } = parseCodeCell('E1037-E1224 and E1229-E1295, E1300')
    expect(problems).toEqual([])
    expect(codes.map((c) => [c.matchKind, c.codeNorm, c.rangeEndNorm])).toEqual([
      ['range', 'E1037', 'E1224'],
      ['range', 'E1229', 'E1295'],
      ['exact', 'E1300', null],
    ])
  })
})

describe('parseCodeCell: problems (the row stops for manual entry)', () => {
  it.each<[string, CodeProblemKind, ParseOptions | undefined]>([
    ['L89.500-L89', 'truncated_range', undefined], // MT: the PDF cut the column; never guess
    ['L89.500-L89...', 'truncated_range', undefined],
    ['32854-32851', 'reversed_range', undefined],
    ['F20.0-32851', 'mixed_system_range', undefined],
    ['F20-F20.9', 'unclear_range', undefined],
    ['ZAF', 'unrecognized', undefined], // a drug class without the source's code system
    ['Infections', 'unrecognized', undefined],
    ['SMI', 'unrecognized', undefined], // a category name in the code column is not a code
    ['F20.0', 'system_mismatch', { system: 'cpt' }],
    ['0001', 'system_mismatch', { system: 'drg' }], // DRGs are exactly 3 digits
    ['F20.0', 'system_mismatch', { system: 'drg' }],
    ['DRG', 'unrecognized', { system: 'drg' }],
  ])('%s -> %s', (raw, problem, options) => {
    const result = parseCodeCell(raw, options)
    expect(result.codes).toEqual([])
    expect(result.problems).toEqual([expect.objectContaining({ raw, problem })])
  })

  it('keeps the good parts of a cell and reports the bad ones', () => {
    const { codes, problems } = parseCodeCell('F20.0, L89.500-L89')
    expect(codes.map((c) => c.codeNorm)).toEqual(['F200'])
    expect(problems.map((p) => p.problem)).toEqual(['truncated_range'])
  })

  it('reports an empty cell', () => {
    expect(parseCodeCell(' ').problems).toEqual([expect.objectContaining({ problem: 'empty' })])
  })
})

describe('parseCodeCell: NDC (CT)', () => {
  const ndc: ParseOptions = { system: 'ndc' }
  it.each<[string, ParseOptions | undefined, string]>([
    ['00054017613', ndc, '00054017613'], // CT: 11 digits stored as text
    ['72888018230', ndc, '72888018230'],
    ['82804019930', undefined, '82804019930'], // no code-system column: inferred
    ['0054-0176-13', ndc, '00054017613'], // 4-4-2: pad the labeler
    ['12345-678-90', ndc, '12345067890'], // 5-3-2: pad the product
    ['12345-6789-0', ndc, '12345678900'], // 5-4-1: pad the package
    ['00054-0176-13', ndc, '00054017613'], // 5-4-2: the 11 digits with hyphens
    ['0054–0176–13', ndc, '00054017613'], // en dashes
  ])('%s -> %s', (raw, options, norm) => {
    expect(one(raw, options)).toEqual({
      rawCode: raw,
      codeSystem: 'ndc',
      codeNorm: norm,
      matchKind: 'exact',
      rangeEndNorm: null,
      includesChildren: 0,
      flags: [],
    })
  })

  it('reads several NDCs in one cell', () => {
    const { codes, problems } = parseCodeCell('0054-0176-13, 72888018230', ndc)
    expect(problems).toEqual([])
    expect(codes.map((c) => c.codeNorm)).toEqual(['00054017613', '72888018230'])
  })

  it.each<[string, CodeProblemKind, ParseOptions | undefined]>([
    ['54017613', 'ndc_unclear', ndc], // a numeric Excel cell that lost its leading zeros
    ['0054017613', 'ndc_unclear', ndc], // 10 digits without hyphens: never guess the padding
    ['123-4567-89', 'ndc_unclear', ndc], // 3-4-2 is no NDC layout
    ['12345-67890-1', 'ndc_unclear', ndc],
    ['0054-017613', 'ndc_unclear', ndc],
    ['00054017613-00054017699', 'ndc_range', ndc],
    ['0054-0176-13 - 0054-0176-99', 'ndc_range', ndc],
    ['00054017613-00054017699', 'ndc_range', undefined],
    ['F20.0', 'system_mismatch', ndc],
    ['BUPRENORPHINE', 'unrecognized', ndc],
  ])('%s -> %s', (raw, problem, options) => {
    const result = parseCodeCell(raw, options)
    expect(result.codes).toEqual([])
    expect(result.problems).toEqual([expect.objectContaining({ raw, problem })])
  })

  it('tells the admin how to fix an NDC it cannot read', () => {
    const [problem] = parseCodeCell('54017613', ndc).problems
    expect(problem?.message).toMatch(/hyphens|11 digits/)
  })

  it('keeps range reading for other systems', () => {
    expect(one('32851-32854', { system: 'cpt' })).toMatchObject({ matchKind: 'range' })
    expect(parseCodeCell('1-2-3', { system: 'cpt' }).problems[0]?.problem).toBe('unrecognized')
  })
})

describe('formatCode', () => {
  it.each([
    ['icd10cm', 'F200', 'F20.0'],
    ['icd10cm', 'F20', 'F20'],
    ['icd10cm', 'S14111A', 'S14.111A'],
    ['cpt', '28400', '28400'],
    ['revenue', '0912', '0912'],
    ['ndc', '00054017613', '00054-0176-13'], // stored as 11 digits, shown 5-4-2
    ['drg', '001', '001'],
  ] as const)('%s %s -> %s', (system, norm, display) => {
    expect(formatCode(system, norm)).toBe(display)
  })
})

describe('code page URLs (docs/seo.md)', () => {
  it.each([
    ['icd10cm', 'F200', '/codes/icd-10-cm/F20.0'],
    ['cpt', '28400', '/codes/cpt/28400'],
    ['hcpcs', 'J7500', '/codes/hcpcs/J7500'],
    ['revenue', '0912', '/codes/revenue/0912'],
    ['drug_class', 'H2G', '/codes/drug-class/H2G'],
    ['ndc', '00054017613', '/codes/ndc/00054-0176-13'],
    ['drg', '001', '/codes/drg/001'],
  ] as const)('%s %s <-> %s', (system, norm, path) => {
    expect(codeUrlPath(system, norm)).toBe(path)
    const [, , slug = '', code = ''] = path.split('/')
    expect(parseCodeUrl(slug, code)).toEqual({ system, codeNorm: norm, canonicalPath: path })
  })

  it('gives no page to codes outside a known system', () => {
    expect(codeUrlPath('other', 'X1')).toBeNull()
  })

  it('accepts lowercase or undotted variants and returns the canonical path for a 301', () => {
    expect(parseCodeUrl('icd-10-cm', 'f200')).toEqual({
      system: 'icd10cm',
      codeNorm: 'F200',
      canonicalPath: '/codes/icd-10-cm/F20.0',
    })
    for (const variant of ['00054017613', '0054-0176-13']) {
      expect(parseCodeUrl('ndc', variant)).toEqual({
        system: 'ndc',
        codeNorm: '00054017613',
        canonicalPath: '/codes/ndc/00054-0176-13',
      })
    }
  })

  it('rejects unknown systems and codes that do not fit the system', () => {
    expect(parseCodeUrl('icd-9', 'F20.0')).toBeNull()
    expect(parseCodeUrl('cpt', 'F20.0')).toBeNull()
    expect(parseCodeUrl('icd-10-cm', 'C34.x')).toBeNull() // wildcards have no page
    expect(parseCodeUrl('ndc', '54017613')).toBeNull() // lost leading zeros: no guess
    expect(parseCodeUrl('drg', '0001')).toBeNull()
  })

  it('pads a short DRG in the URL and returns the canonical path', () => {
    expect(parseCodeUrl('drg', '1')).toEqual({
      system: 'drg',
      codeNorm: '001',
      canonicalPath: '/codes/drg/001',
    })
  })
})

describe('entryCovers', () => {
  const entry = (raw: string, options?: ParseOptions) => one(raw, options)
  const icd = (code: string) => ({ system: 'icd10cm', codeNorm: normalizeCode(code) }) as const

  it.each([
    ['F20.0', 'F20.0', true],
    ['F20.0', 'F20.01', false],
    ['C34.x', 'C34.1', true], // prefix
    ['C34.x', 'C34', true],
    ['C34.x', 'C35.0', false],
    ['F41.*-F42.*', 'F41.1', true], // wildcard range covers whole categories
    ['F41.*-F42.*', 'F42.9', true],
    ['F41.*-F42.*', 'F43.0', false],
    ['F41.*-F42.*', 'F40.9', false],
    ['E08.621-E08.622', 'E08.621', true], // exact range compares whole codes
    ['E08.621-E08.622', 'E08.6219', false],
    ['E08.621-E08.623', 'E08.622', true],
    ['D80-D83', 'D81', true], // category range, scope unclear: only the listed categories
    ['D80-D83', 'D81.0', false],
  ])('%s covers %s: %s', (raw, code, covered) => {
    expect(entryCovers(entry(raw), icd(code))).toBe(covered)
  })

  it('covers children of an exact code only when includes_children = 1', () => {
    const f20 = entry('F20')
    expect(entryCovers({ ...f20, includesChildren: 1 }, icd('F20.0'))).toBe(true)
    expect(entryCovers({ ...f20, includesChildren: 0 }, icd('F20.0'))).toBe(false)
    expect(entryCovers({ ...f20, includesChildren: null }, icd('F20.0'))).toBe(false)
  })

  it('covers numeric ranges and never crosses code systems', () => {
    const cpt = entry('32851–32854')
    expect(entryCovers(cpt, { system: 'cpt', codeNorm: '32853' })).toBe(true)
    expect(entryCovers(cpt, { system: 'cpt', codeNorm: '32855' })).toBe(false)
    expect(entryCovers(entry('J7500-J7599'), { system: 'hcpcs', codeNorm: 'J7501' })).toBe(true)
    expect(
      entryCovers(entry('A0103', { system: 'icd10cm' }), { system: 'hcpcs', codeNorm: 'A0103' }),
    ).toBe(false)
  })
})

describe('hostile input (CodeQL js/polynomial-redos, PR #13)', () => {
  // The API runs parseCodeCell on uploaded rows, so a crafted cell must not stall the Worker.
  const fast = (fn: () => unknown) => {
    const started = performance.now()
    fn()
    return performance.now() - started
  }

  // Called directly, past the cell length limit, so the functions themselves must be linear.
  const spaces = ' '.repeat(20_000)
  it.each([
    ['split: many spaces', () => splitCodeList(`F20${spaces}x`)],
    ['split: many spaces around "and"', () => splitCodeList(`F20 ${spaces}and${spaces}`)],
    [
      'cell: many spaces around a dash',
      () => parseCodeCell(`F20${' '.repeat(900)}-${' '.repeat(900)}x`),
    ],
    ['URL: many X after a code', () => parseCodeUrl('icd-10-cm', `A90${'X'.repeat(20_000)}1`)],
    ['URL: many X at the end', () => parseCodeUrl('icd-10-cm', `A90${'X'.repeat(20_000)}`)],
  ])('%s', (_name, fn) => {
    expect(fast(fn)).toBeLessThan(50)
  })

  it('refuses cells longer than any real code list cell', () => {
    expect(parseCodeCell('F20.0, '.repeat(1_000)).problems).toEqual([
      expect.objectContaining({ problem: 'too_long' }),
    ])
  })
})

// Code systems added in migration 0020 (2026-12-16 batch). Each is set only from the source's
// code-system column or a bulk action, never inferred from the shape (docs/data-model.md).
describe('parseCodeCell: SNOMED CT, ICD-10-PCS, place of service, type of bill, LOINC, MedID', () => {
  it.each<[string, ParseOptions, Expected]>([
    // NC "SNOMED": concept IDs, 6 to 18 digits
    ['192127007', { system: 'snomed' }, { codeSystem: 'snomed', codeNorm: '192127007' }],
    ['106004', { system: 'snomed' }, { codeSystem: 'snomed', codeNorm: '106004' }],
    // 11 digits: an NDC's shape, but the column says SNOMED
    ['44054006123', { system: 'snomed' }, { codeSystem: 'snomed', codeNorm: '44054006123' }],
    [
      '999000011000000103',
      { system: 'snomed' },
      { codeSystem: 'snomed', codeNorm: '999000011000000103' },
    ],
    // UT, MN, NC: ICD-10-PCS, 7 characters
    ['HZ2ZZZZ', { system: 'icd10pcs' }, { codeSystem: 'icd10pcs', codeNorm: 'HZ2ZZZZ' }],
    ['02YA0Z0', { system: 'icd10pcs' }, { codeSystem: 'icd10pcs', codeNorm: '02YA0Z0' }],
    // UT, MN "POS": 2 digits; a numeric cell loses the zero
    ['12', { system: 'pos' }, { codeSystem: 'pos', codeNorm: '12' }],
    ['04', { system: 'pos' }, { codeSystem: 'pos', codeNorm: '04' }],
    ['4', { system: 'pos' }, { codeSystem: 'pos', codeNorm: '04' }],
    // UT "TOB": 3 digits as printed, stored in the 4-digit UB-04 form
    ['110', { system: 'tob' }, { codeSystem: 'tob', codeNorm: '0110' }],
    ['0111', { system: 'tob' }, { codeSystem: 'tob', codeNorm: '0111' }],
    // NC "LOINC": digits, a hyphen and a check digit; stored as digits, like NDCs
    ['100445-6', { system: 'loinc' }, { codeSystem: 'loinc', codeNorm: '1004456' }],
    ['2345-7', { system: 'loinc' }, { codeSystem: 'loinc', codeNorm: '23457' }],
    // NV "First Databank MedID Drug Concept Code": digits
    ['45503', { system: 'medid' }, { codeSystem: 'medid', codeNorm: '45503' }],
    ['1628', { system: 'medid' }, { codeSystem: 'medid', codeNorm: '1628' }],
  ])('%s %j', (raw, options, expected) => {
    expect(one(raw, options)).toMatchObject({
      rawCode: raw,
      matchKind: 'exact',
      includesChildren: 0,
      flags: [],
      ...expected,
    })
  })

  it.each<[string, CodeProblemKind, ParseOptions]>([
    ['12345', 'system_mismatch', { system: 'snomed' }], // too short
    ['1234567890123456789', 'unrecognized', { system: 'snomed' }], // too long
    ['0BY', 'unrecognized', { system: 'icd10pcs' }], // MN: a truncated PCS code is not read
    ['123', 'system_mismatch', { system: 'pos' }],
    ['12345', 'system_mismatch', { system: 'tob' }],
    ['12345', 'system_mismatch', { system: 'loinc' }], // the check digit is required
    ['12345-67', 'unrecognized', { system: 'loinc' }],
    ['F20.0', 'system_mismatch', { system: 'medid' }],
  ])('%s -> %s %j', (raw, problem, options) => {
    const result = parseCodeCell(raw, options)
    expect(result.codes).toEqual([])
    expect(result.problems).toEqual([expect.objectContaining({ raw, problem })])
  })

  it('never infers the new systems from the shape', () => {
    expect(inferCodeSystem('44054006123').system).toBe('ndc')
    expect(inferCodeSystem('12').system).toBeNull()
    expect(inferCodeSystem('110').system).toBe('revenue')
    expect(inferCodeSystem('100445-6').system).toBeNull()
  })
})

describe('parseCodeCell: what stays as it was', () => {
  // A stored entry is checked by reading its raw code again (drafts.ts, validateDraftEntry), so
  // these readings cannot change without a data migration.
  it('keeps a CPT code under the HCPCS system a mismatch (review.ts reads it as CPT)', () => {
    expect(parseCodeCell('90935', { system: 'hcpcs' }).problems[0]?.problem).toBe('system_mismatch')
  })
})

describe('parseCodeCell: revenue code families (MN, migration 0021)', () => {
  // A 3-digit revenue code with its leading zero (`065`) is the family 065X, 0650–0659, as
  // UB-04 manuals write it. Without the zero (`912`) it is one code that lost its zero.
  it.each(['065', '065X', '065x', '065*', ' 065 '])('%s is the family 065X', (raw) => {
    for (const options of [{ system: 'revenue' as const }, {}]) {
      expect(one(raw, options)).toMatchObject({
        codeSystem: 'revenue',
        codeNorm: '065',
        matchKind: 'prefix',
        rangeEndNorm: null,
        includesChildren: 1,
        flags: [],
      })
    }
  })

  it('keeps padding codes that lost their zero, and 4-digit codes as written', () => {
    expect(one('912', { system: 'revenue' })).toMatchObject({
      codeNorm: '0912',
      matchKind: 'exact',
    })
    expect(one('0650', { system: 'revenue' })).toMatchObject({
      codeNorm: '0650',
      matchKind: 'exact',
    })
    expect(one('0065', { system: 'revenue' })).toMatchObject({
      codeNorm: '0065',
      matchKind: 'exact',
    })
    // 000–009 are not families (the real 4-digit codes there are 0001 and 0022–0024).
    expect(one('001', { system: 'revenue' })).toMatchObject({
      codeNorm: '0001',
      matchKind: 'exact',
    })
  })

  it('reads a range of families as whole families', () => {
    expect(one('065-069', { system: 'revenue' })).toMatchObject({
      codeNorm: '065',
      matchKind: 'range',
      rangeEndNorm: '069',
      includesChildren: 1,
      flags: [],
    })
    expect(one('0650-0659', { system: 'revenue' })).toMatchObject({
      codeNorm: '0650',
      rangeEndNorm: '0659',
      includesChildren: 0,
    })
  })

  it('covers the family’s codes only', () => {
    const family = one('065X', { system: 'revenue' })
    const covers = (codeNorm: string) => entryCovers(family, { system: 'revenue', codeNorm })
    expect(['0650', '0651', '0659'].map(covers)).toEqual([true, true, true])
    expect(['0660', '0065', '0640', '6500'].map(covers)).toEqual([false, false, false, false])
    const range = one('065-066', { system: 'revenue' })
    expect(entryCovers(range, { system: 'revenue', codeNorm: '0669' })).toBe(true)
    expect(entryCovers(range, { system: 'revenue', codeNorm: '0670' })).toBe(false)
  })

  it('has no code page, like an ICD-10-CM wildcard', () => {
    expect(parseCodeUrl('revenue', '065')).toBeNull()
    expect(parseCodeUrl('revenue', '065X')).toBeNull()
    expect(parseCodeUrl('revenue', '912')?.canonicalPath).toBe('/codes/revenue/0912')
  })

  it('stays an ICD-10-CM wildcard where the shape is ICD', () => {
    expect(one('F20.X')).toMatchObject({
      codeSystem: 'icd10cm',
      codeNorm: 'F20',
      matchKind: 'prefix',
    })
  })
})

describe('formatCode and URLs: the new systems', () => {
  it.each([
    ['snomed', '192127007', '192127007', '/codes/snomed-ct/192127007'],
    ['icd10pcs', 'HZ2ZZZZ', 'HZ2ZZZZ', '/codes/icd-10-pcs/HZ2ZZZZ'],
    ['pos', '04', '04', '/codes/place-of-service/04'],
    ['tob', '0110', '0110', '/codes/type-of-bill/0110'],
    ['loinc', '1004456', '100445-6', '/codes/loinc/100445-6'],
    ['medid', '45503', '45503', '/codes/medid/45503'],
  ] as const)('%s %s', (system, norm, display, path) => {
    expect(formatCode(system, norm)).toBe(display)
    expect(codeUrlPath(system, norm)).toBe(path)
    const [, , slug = '', code = ''] = path.split('/')
    expect(parseCodeUrl(slug, code)).toEqual({ system, codeNorm: norm, canonicalPath: path })
  })

  it('pads a short place of service or type of bill and returns the canonical path', () => {
    expect(parseCodeUrl('place-of-service', '4')?.canonicalPath).toBe('/codes/place-of-service/04')
    expect(parseCodeUrl('type-of-bill', '110')?.canonicalPath).toBe('/codes/type-of-bill/0110')
  })
})
