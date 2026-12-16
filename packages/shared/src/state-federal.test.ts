import { describe, expect, it } from 'vitest'

import {
  decodeStateFederal,
  encodeStateFederal,
  parseStateFederalCell,
  stateFederalCategoriesSchema,
} from './state-federal'

describe('parseStateFederalCell', () => {
  it('reads each of the five labels Indiana publishes', () => {
    expect(parseStateFederalCell('Serious or complex medical condition')).toEqual({
      categories: ['serious_complex_medical'],
      unknown: [],
    })
    expect(parseStateFederalCell('Physical, intellectual or developmental disability')).toEqual({
      categories: ['physical_idd_adl'],
      unknown: [],
    })
    expect(parseStateFederalCell('Substance use disorder').categories).toEqual(['sud'])
    expect(parseStateFederalCell('Blind or disabled').categories).toEqual(['blind_or_disabled'])
    expect(parseStateFederalCell('Disabling mental disorder').categories).toEqual([
      'disabling_mental_disorder',
    ])
  })

  it('ignores case, punctuation and extra spaces, and reads the law’s own words', () => {
    expect(parseStateFederalCell('  SUBSTANCE-USE  disorder. ').categories).toEqual(['sud'])
    expect(
      parseStateFederalCell('physical intellectual & developmental disabilities').categories,
    ).toEqual(['physical_idd_adl'])
    expect(parseStateFederalCell('with a serious or complex medical condition').categories).toEqual(
      ['serious_complex_medical'],
    )
    expect(
      parseStateFederalCell('Blind or disabled (as defined in section 1614)').categories,
    ).toEqual(['blind_or_disabled'])
  })

  it('splits two categories on “;”, in federal order, each once', () => {
    expect(
      parseStateFederalCell(
        'Physical, intellectual or developmental disability; Serious or complex medical condition',
      ),
    ).toEqual({ categories: ['physical_idd_adl', 'serious_complex_medical'], unknown: [] })
    expect(
      parseStateFederalCell('Serious or complex medical condition;Substance use disorder; sud')
        .categories,
    ).toEqual(['sud', 'serious_complex_medical'])
  })

  it('reads Washington’s abbreviations from its Cover Page', () => {
    const read = (text: string) => parseStateFederalCell(text).categories
    expect(read('SCMC')).toEqual(['serious_complex_medical'])
    expect(read('DMD')).toEqual(['disabling_mental_disorder'])
    expect(read('PD-ID-DD')).toEqual(['physical_idd_adl'])
    expect(read('SUD')).toEqual(['sud'])
    expect(read('blind or disabled')).toEqual(['blind_or_disabled'])
    expect(read('pd id dd; scmc')).toEqual(['physical_idd_adl', 'serious_complex_medical'])
  })

  it('reads Ohio’s clause letters only when the whole cell is the letter', () => {
    const read = (text: string) => parseStateFederalCell(text)
    expect(read('aa').categories).toEqual(['blind_or_disabled'])
    expect(read('bb').categories).toEqual(['sud'])
    expect(read('(bb)').categories).toEqual(['sud'])
    expect(read(' BB ').categories).toEqual(['sud'])
    expect(read('cc').categories).toEqual(['disabling_mental_disorder'])
    expect(read('(dd)').categories).toEqual(['physical_idd_adl'])
    expect(read('EE').categories).toEqual(['serious_complex_medical'])
    expect(read('Developmental Disability').categories).toEqual(['physical_idd_adl'])
    expect(read('bb abuse')).toEqual({ categories: [], unknown: ['bb abuse'] })
    expect(read('Feeding').unknown).toEqual(['Feeding'])
    expect(read('ff').unknown).toEqual(['ff'])
  })

  it('reads Nevada’s and Montana’s spellings', () => {
    const read = (text: string) => parseStateFederalCell(text).categories
    expect(read('Serious or Complex Medical Condition*')).toEqual(['serious_complex_medical'])
    expect(read('Physical Intellectual Developmental Disability')).toEqual(['physical_idd_adl'])
    expect(read('Physical Intellectual or Developmental Disability')).toEqual(['physical_idd_adl'])
    expect(read('Diabling Mental Disorder')).toEqual(['disabling_mental_disorder'])
    expect(read('Blind or Disabled')).toEqual(['blind_or_disabled'])
    expect(read('Blind/Disabled')).toEqual(['blind_or_disabled'])
    expect(read('B')).toEqual(['blind_or_disabled'])
    expect(read('SID-SDD-SPD')).toEqual(['physical_idd_adl'])
    expect(read('SID-SDD-SPD, SCMC')).toEqual(['physical_idd_adl', 'serious_complex_medical'])
  })

  it('splits on “,” only when every part is a category', () => {
    expect(parseStateFederalCell('SCMC, frailty')).toEqual({
      categories: [],
      unknown: ['SCMC, frailty'],
    })
  })

  it('splits on “ / ” only when every part is a category (North Carolina)', () => {
    const read = (text: string) => parseStateFederalCell(text).categories
    expect(read('Serious or Complex Medical Condition / Physical/IDD')).toEqual([
      'physical_idd_adl',
      'serious_complex_medical',
    ])
    expect(read('Disabling Mental Disorder / Substance Use Disorder / Physical/IDD')).toEqual([
      'sud',
      'disabling_mental_disorder',
      'physical_idd_adl',
    ])
    expect(
      read(
        'Physical, intellectual or developmental disability that significantly impairs their ability to perform 1 or more activities of daily living',
      ),
    ).toEqual(['physical_idd_adl'])
    expect(parseStateFederalCell('SCMC / frailty')).toEqual({
      categories: [],
      unknown: ['SCMC / frailty'],
    })
  })

  it('reads an empty cell as none', () => {
    expect(parseStateFederalCell('')).toEqual({ categories: [], unknown: [] })
    expect(parseStateFederalCell(' ; ')).toEqual({ categories: [], unknown: [] })
  })

  it('returns text it does not know, and never our own two categories', () => {
    expect(parseStateFederalCell('Frailty indicators; Substance use disorder')).toEqual({
      categories: ['sud'],
      unknown: ['Frailty indicators'],
    })
    expect(parseStateFederalCell('Not yet classified').unknown).toEqual(['Not yet classified'])
    expect(parseStateFederalCell('state_specific').unknown).toEqual(['state_specific'])
  })
})

describe('encodeStateFederal and decodeStateFederal', () => {
  it('stores the enum values joined by commas, null for none', () => {
    expect(encodeStateFederal(['sud', 'serious_complex_medical'])).toBe(
      'sud,serious_complex_medical',
    )
    expect(encodeStateFederal([])).toBeNull()
    expect(decodeStateFederal('sud,serious_complex_medical')).toEqual([
      'sud',
      'serious_complex_medical',
    ])
    expect(decodeStateFederal(null)).toEqual([])
    expect(decodeStateFederal('')).toEqual([])
  })

  it('drops values that are not law categories when reading', () => {
    expect(decodeStateFederal('unmapped,sud,nonsense')).toEqual(['sud'])
  })
})

describe('stateFederalCategoriesSchema', () => {
  it('accepts the five law categories, each once', () => {
    expect(stateFederalCategoriesSchema.safeParse(['sud', 'blind_or_disabled']).success).toBe(true)
    expect(stateFederalCategoriesSchema.safeParse(['unmapped']).success).toBe(false)
    expect(stateFederalCategoriesSchema.safeParse(['state_specific']).success).toBe(false)
    expect(stateFederalCategoriesSchema.safeParse(['sud', 'sud']).success).toBe(false)
  })
})
