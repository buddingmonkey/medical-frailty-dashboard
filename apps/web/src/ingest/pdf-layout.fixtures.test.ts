import { guessColumnRoles, type RawTable } from '@mfcd/shared'
import { describe, expect, it } from 'vitest'

import gaA from './fixtures/pdf-pages-ga-a.json'
import gaA2612 from './fixtures/pdf-pages-ga-a-2026-12.json'
import gaB from './fixtures/pdf-pages-ga-b.json'
import gaB2612 from './fixtures/pdf-pages-ga-b-2026-12.json'
import la from './fixtures/pdf-pages-la.json'
import ma from './fixtures/pdf-pages-ma.json'
import me from './fixtures/pdf-pages-me.json'
import mi from './fixtures/pdf-pages-mi.json'
import mt from './fixtures/pdf-pages-mt.json'
import mt2612 from './fixtures/pdf-pages-mt-2026-12.json'
import ne from './fixtures/pdf-pages-ne.json'
import ne2612 from './fixtures/pdf-pages-ne-2026-12.json'
import nv from './fixtures/pdf-pages-nv.json'
import ut from './fixtures/pdf-pages-ut.json'
import utCentred from './fixtures/pdf-pages-ut-centred.json'
import { pageText, type PdfPageText, rebuildPdfTables } from './pdf-layout'

// Real pages from the states' PDFs (text runs only; fixtures/pdf-pages.make.test.ts
// writes them). Each case below is a row this adapter once got wrong.

interface Snapshot {
  source: string
  fonts: string[]
  pages: { page: number; items: (string | number)[][] }[]
}

function load(snapshot: Snapshot): PdfPageText[] {
  return snapshot.pages.map((p) => ({
    page: p.page,
    items: p.items.map(([text, x, y, width, height, font]) => ({
      text: String(text),
      x: Number(x),
      y: Number(y),
      width: Number(width),
      height: Number(height),
      font: snapshot.fonts[Number(font)] ?? '',
    })),
  }))
}

function read(snapshot: Snapshot) {
  return rebuildPdfTables(load(snapshot), { name: snapshot.source, wrap: 'auto' })
}

/** The row whose code cell is `code`, as header → cell. */
function rowFor(table: RawTable | undefined, code: string): Record<string, string> | undefined {
  if (!table) return undefined
  const col = guessColumnRoles(table.header).indexOf('code')
  const row = table.rows.find((r) => r.cells[col] === code)
  return row && Object.fromEntries(table.header.map((h, i) => [h, row.cells[i] ?? '']))
}

const column = (table: RawTable | undefined, name: string) => {
  const i = table?.header.indexOf(name) ?? -1
  return table?.rows.map((r) => r.cells[i] ?? '') ?? []
}

describe('Georgia (Excel print, wrapped text above the code)', () => {
  it('Attachment A: one table across pages whose columns move', () => {
    const { tables, wrap } = read(gaA)
    expect(wrap).toBe('above')
    expect(tables.map((t) => t.name)).toEqual(['Pages 1–2'])
    expect(tables[0]?.header).toEqual(['Code', 'Code Type', 'Description', 'Yes/ No', 'Rationale'])
    expect(new Set(column(tables[0], 'Code Type'))).toEqual(new Set(['ICD-10-CM']))
    expect(rowFor(tables[0], 'F10.96')?.['Description']).toBe(
      'Alcohol use, unspecified with alcohol-induced persisting amnestic disorder',
    )
    expect(rowFor(tables[0], 'F19.17')?.['Description']).toBe(
      'Other psychoactive substance abuse with psychoactive substance-induced persisting dementia',
    )
  })

  it('Attachment B: a row the state left without a code stays on its own', () => {
    const { tables } = read(gaB)
    const table = tables[0]
    const codeless = table?.rows.filter((r) => r.cells[0] === '')
    expect(codeless).toEqual([
      {
        cells: [
          '',
          '',
          'Nonsuicidal self-harm',
          'Yes',
          'Intentional self-harm - indicates severe psychiatric vulnerability',
        ],
        locator: 'page 60, line 16',
      },
    ])
    expect(rowFor(table, 'F71')?.['Description']).toBe('Moderate intellectual disabilities')
    // "Yes" printed a little below the code line still belongs to its row.
    expect(rowFor(table, 'F13')?.['Rationale']).toBe('Acute condition per new directive')
    expect(rowFor(table, 'F13.121')?.['Description']).toBe(
      'Sedative, hypnotic or anxiolytic abuse with intoxication delirium',
    )
    // Page 151 centers its codes; one wraps its rationale.
    expect(rowFor(table, 'L89.000')?.['Code Type']).toBe('ICD-10-CM')
    expect(rowFor(table, 'L12.1')?.['Rationale']).toBe(
      'Cicatricial pemphigoid - autoimmune blistering disease, can cause scarring, blindness, airway compromise',
    )
    expect(new Set(column(table, 'Yes/ No'))).toEqual(new Set(['Yes']))
  })
})

describe('Louisiana (printed to PDF, wrapped text below the code)', () => {
  const { tables, wrap } = read(la)
  const table = tables[0]

  it('reads the two-line header and every designation', () => {
    expect(wrap).toBe('below')
    expect(tables).toHaveLength(1)
    expect(table?.header).toEqual([
      'Category',
      'Sub-Category',
      'Group',
      'Code Designation',
      'Description',
      'Code',
    ])
    // E08.621-E08.622 has no designation in the source.
    expect(new Set(column(table, 'Code Designation'))).toEqual(new Set(['0', '1', '2', '']))
    expect(rowFor(table, 'E08.621-E08.622')?.['Code Designation']).toBe('')
  })

  it('joins wrapped descriptions and groups', () => {
    expect(rowFor(table, 'F31.10')?.['Description']).toBe(
      'Bipolar disorder, current episode manic without psychotic features, unspecified',
    )
    expect(rowFor(table, 'E11.10')?.['Group']).toBe(
      'ICD-10-CM - Diabetes With Acute or Severe Metabolic Complications',
    )
  })

  it('splits runs that hold two cells, and keeps overflowing text whole', () => {
    expect(rowFor(table, 'H7X')?.['Description']).toBe(
      'ANTIPSYCHOTICS, ATYP, D2 PARTIAL AGONIST/5HT M',
    )
    expect(rowFor(table, 'Z47.31')?.['Description']).toBe(
      'Aftercare following explantation of shoulder joint prosthesis',
    )
    expect(rowFor(table, 'J47.*')).toMatchObject({
      'Code Designation': '0',
      Description: 'Bronchiectasis',
    })
    expect(rowFor(table, 'E0134')?.['Description']).toBe(
      'Rigid walker, wheeled, with enclosed frame (often with an integrated seat/frame structure).',
    )
    // Printed right of the code column on the last page.
    expect(rowFor(table, '47428')?.['Description']).toBe('Brincidofovir')
  })
})

describe('Montana (title, mixed alignment)', () => {
  const { tables, titleText } = read(mt)
  const table = tables[0]

  it('keeps the title text for the state-name check', () => {
    expect(titleText).toContain('Medically Frail')
    expect(titleText).not.toContain('Condition Name')
  })

  it('skips the title lines and reads one tier and category per row', () => {
    expect(table?.header).toEqual(['Category', 'Category', 'Condition Name', 'Code', 'Code Name'])
    // Both columns are headed "Category": the tier is the first, the category the second.
    expect(new Set(table?.rows.map((r) => r.cells[0]))).toEqual(
      new Set(['Tier 1 - DPHHS Approved Condition', 'Tier 2 - Frailty Indicators']),
    )
    expect(table?.rows.every((r) => /^[A-Za-z/, -]+$/.test(r.cells[1] ?? ''))).toBe(true)
  })

  it('code at the bottom of its row (page 2) and at the top (page 4)', () => {
    expect(rowFor(table, 'C78')?.['Code Name']).toBe(
      'Secondary malignant neoplasm of respiratory and digestive organs',
    )
    const f19 = table?.rows.find((r) => r.cells[3] === 'F19.250')?.cells
    expect(f19).toEqual([
      'Tier 1 - DPHHS Approved Condition',
      'SUD',
      'Other psychoactive substance use (including polysubstance use)',
      'F19.250',
      'Other psychoactive substance dependence with psychoactive substance-induced psychotic disorder with delusions',
    ])
  })

  it('keeps the truncated range as printed', () => {
    expect(rowFor(table, 'L89.500-L89')?.['Code Name']).toBe(
      'Pressure ulcer of ankle (right/left/unspecified, all stages)',
    )
  })
})

describe('pageText (the text an AI assistant gets)', () => {
  it('writes a page as lines, top to bottom, with the cells of a line apart', () => {
    const [first] = load(mt)
    if (!first) throw new Error('no page')
    const lines = pageText(first).split('\n')
    expect(lines.findIndex((l) => l.includes('Condition Name'))).toBeLessThan(
      lines.findIndex((l) => /\b[A-Z]\d{2}(\.\w+)?\b/.test(l)),
    )
    expect(lines.find((l) => l.includes('Code Name'))).toMatch(/Code {2,}Code Name/)
  })
})

describe('Nebraska (contents page, chapters, CPT table)', () => {
  const { tables, titleText } = read(ne)

  it('keeps the contents page text for the state-name check', () => {
    expect(titleText).toMatch(/Nebraska/i)
  })

  it('skips the contents page and the page numbers, and starts a table per header', () => {
    expect(tables.map((t) => [t.name, t.header])).toEqual([
      ['Pages 2–294', ['Diagnosis code', 'Description']],
      ['Page 295', ['CPT/HCPC code', 'description']],
    ])
    expect(rowFor(tables[0], 'A0103')?.['Description']).toBe('Typhoid pneumonia')
    expect(tables[0]?.rows.at(-1)?.cells).toEqual(['Z9981', 'Dependence on supplemental oxygen'])
  })

  it('joins codes and descriptions that wrap in the CPT table', () => {
    const cpt = tables[1]
    expect(cpt?.rows).toHaveLength(27)
    expect(rowFor(cpt, '33927, 33928, 33929, 33935, 33945')?.['description']).toBe(
      '(heart transplant)',
    )
    expect(rowFor(cpt, 'E1037-E1224 and E1229-E1295')?.['description']).toBe('wheelchairs')
    expect(rowFor(cpt, 'T2042, X2042, T2043, T2044, T2045.')?.['description']).toBe(
      'Hospice care (home, assisted living, SNF, inpatient, respite, etc.)',
    )
    expect(rowFor(cpt, '90947')?.['description']).toBe(
      'Dialysis procedure other than hemodialysis requiring repeated evaluations by a physician or other qualified health care professional, with or without substantial revision of dialysis prescription',
    )
  })
})

describe('Nebraska, December 2026 (a column empty on the page, codes at the right of their cell)', () => {
  const { tables } = read(ne2612)
  const table = tables[0]
  const onPage = (page: number) =>
    table?.rows.filter((r) => r.locator.startsWith(`page ${String(page)},`)) ?? []

  it('reads the ICD-10-CM pages with all four columns', () => {
    expect(tables.map((t) => [t.name, t.header])).toEqual([
      ['Pages 2–321', ['Diagnosis code / CPT/HCPC code', 'Description', 'Tier', 'Condition title']],
    ])
    expect(rowFor(table, 'X832XXA')).toEqual({
      'Diagnosis code / CPT/HCPC code': 'X832XXA',
      Description: 'Intentional self-harm by exposure to extremes of cold, initial encounter',
      Tier: '2',
      'Condition title': 'External Causes of Morbidity (V00-Y99', // Clipped in the PDF.
    })
  })

  it('keeps the CPT/HCPCS page in its columns, though it leaves Condition title empty', () => {
    // Page 321 prints no condition titles, and some codes at the right edge of the code cell.
    expect(onPage(321).map((r) => r.cells)).toEqual(
      [
        ['27220-27228', 'femur fx and hip socket', '2'],
        ['27230-27248', 'Hip and femur fracture procedures', '2'],
        ['22551-22899', 'Spinal procedures', '2'],
        ['63001–63048', 'Decompression (laminectomy)', '2'],
        ['63267–63291', 'Spinal cord procedures', '2'],
        [
          '90935',
          'Hemodialysis procedure with single evaluation by a physician or other qualified health care professional',
          '2',
        ],
        [
          '90937',
          'Hemodialysis procedure requiring repeated evaluations with or without substantial revisions of dialysis prescription',
          '2',
        ],
        [
          '90960',
          'End-Stage Renal Disease related services monthly, for patients 20 years of age and older; with 4 or more face-to-face visits by a physician or other qualified health care professional',
          '2',
        ],
        [
          '90961',
          'With 2-3 face-to face visits by a physician or other qualified health care professional',
          '2',
        ],
        [
          '90962',
          'With 1 face-to face visits by a physician or other qualified health care professional',
          '2',
        ],
        [
          '90945',
          'Dialysis procedure other than hemodialysis with single evaluation by a physician or other qualified health care professional',
          '2',
        ],
        [
          '90947',
          'Dialysis procedure other than hemodialysis requiring repeated evaluations by a physician or other qualified health care professional, with or without substantial revision of dialysis prescription',
          '2',
        ],
        ['E0466–E0471', '(BiPAP / ventilator)', '2'],
        ['E1390–E1392', '(home oxygen)', '2'],
        ['33927, 33928, 33929, 33935, 33945', '(heart transplant)', '2'],
        ['32851–32854', 'Lung Transplant', '2'],
        ['49082–49083', 'Abdominal Paracentesis', '2'],
        ['32554-32557', 'thoracentesis', '2'],
        ['37182–37183', 'TIPS Procedure (Transjugular intrahepatic portosystemic shunt)', '2'],
        ['47135', 'Liver Transplant', '2'],
        ['33230 and 33240', 'insertion of the generator', '2'],
        ['33225', '(Cardiac Resynchronization Therapy-D)', '2'],
        ['33249', '(Implantable Cardioverter Defibrillator insertion)', '2'],
        ['33975–33983', '(Ventricular Assist Device/LVAD)', '2'],
        ['33990-33995', 'PVAD', '2'],
        [
          'T2042, X2042, T2043, T2044, T2045.',
          'Hospice care (home, assisted living, SNF, inpatient, respite, etc.)',
          '2',
        ],
        ['E1037-E1224 and E1229-E1295', 'wheelchairs', '2'],
      ].map((cells) => [...cells, '']),
    )
  })
})

describe('Massachusetts (no header row: one "CODE - DESCRIPTION" run per line)', () => {
  const { tables, titleText } = read(ma)

  it('reads the lines as a Code | Description table, without the page title or number', () => {
    expect(tables.map((t) => [t.name, t.header])).toEqual([
      ['Pages 2–154', ['Code', 'Description']],
    ])
    const rows = tables[0]?.rows ?? []
    expect(rows[0]).toEqual({ cells: ['A150', 'TUBERCULOSIS OF LUNG'], locator: 'page 2, line 1' })
    expect(rows.every((r) => /^[A-Z]\d[0-9A-Z]{1,5}$/.test(r.cells[0] ?? ''))).toBe(true)
    // The first " - " splits; the rest belongs to the description.
    expect(rowFor(tables[0], 'A1781')?.['Description']).toBe('TUBERCULOMA OF BRAIN AND SPINAL CORD')
  })

  it('keeps the first page as title text', () => {
    expect(titleText).toContain('MassHealth')
  })
})

describe('Michigan (a footer on every page)', () => {
  const { tables, titleText } = read(mi)

  it('drops the footer "Rev. 12/8/26 | Page N of 142 | SUBJECT TO CHANGE"', () => {
    expect(tables.map((t) => [t.name, t.header])).toEqual([
      ['Pages 1–2', ['Diagnosis Code', 'Short Description']],
      ['Pages 137–142', ['Code', 'Short Description']],
    ])
    const text = tables.flatMap((t) => t.rows.map((r) => r.cells.join(' ')))
    expect(text.filter((t) => /SUBJECT TO CHANGE|Rev\. 12/.test(t))).toEqual([])
    expect(tables.every((t) => t.rows.every((r) => r.cells[0] !== ''))).toBe(true)
    expect(titleText).toContain('Michigan Department of Health and Human Services')
  })
})

describe('Maine (a footer and a page header on every page)', () => {
  it('drops the footer, the line under it and the "Version" and "Date" lines', () => {
    // Page 2 (the summary, not code data) prints its footer without the colon.
    const { tables } = read(me)
    const codeTables = tables.filter((t) => t.name !== 'Page 2')
    const text = codeTables.flatMap((t) => t.rows.map((r) => r.cells.join(' ')))
    expect(text.filter((t) => /MaineCare Work Requirements|Version: 1|Date: 12/.test(t))).toEqual(
      [],
    )
  })
})

describe('Utah (sections: a heading, then a header, per section)', () => {
  const { tables } = read(ut)
  const diagnoses = tables.find(
    (t) => t.header.join('|') === 'Code|Description|Section|Section note|Tier',
  )
  const services = tables.find((t) => t.header[2] === 'Codeset')

  it('adds the section heading, its second line and its tier to every row below it', () => {
    expect(rowFor(diagnoses, 'R532')).toEqual({
      Code: 'R532',
      Description: 'FUNCTIONAL QUADRIPLEGIA',
      Section: 'Activities of Daily Living (ADL) Tier 1 Diagnoses (ICD-10-CM)',
      'Section note': '',
      Tier: 'Tier 1',
    })
    expect(rowFor(diagnoses, 'S12000A')?.['Section']).toBe(
      'Amputations and Fractures Tier 1 Diagnoses (ICD-10-CM)',
    )
  })

  it('carries a heading at the foot of a page to the next page, with its second line', () => {
    // The fixture skips pages 3–392, so page 393 is still in the section page 2 started.
    expect(rowFor(diagnoses, 'S24119A')?.['Section']).toMatch(/^Amputations and Fractures/)
    expect(rowFor(diagnoses, 'G0401')).toMatchObject({
      Section: 'Neurological Tier 2 Diagnoses (ICD-10-CM)',
      'Section note': 'In combination with Serious or Complex Medical Conditions (SCMC) Services',
      Tier: 'Tier 2',
    })
    expect(rowFor(diagnoses, 'G10')?.['Section']).toMatch(/^Neurological Tier 2/)
  })

  it('reads a heading at the top of a page', () => {
    const first = diagnoses?.rows.find((r) => r.locator.startsWith('page 410,'))
    expect(first?.cells[2]).toBe('Neuromuscular Tier 2 Diagnoses (ICD-10-CM)')
    expect(first?.cells[3]).toBe('In combination with Activities of Daily Living (ADL) Services')
  })

  it('leaves no heading or repeated header as a row', () => {
    for (const table of [diagnoses, services]) {
      expect(
        table?.rows.filter((r) => /Diagnoses \(ICD|^Code$|Services$/.test(r.cells[0] ?? '')),
      ).toEqual([])
    }
  })

  it('keeps the service tables one table with sections, and loses no code', () => {
    expect(services?.header).toEqual(['Code', 'Description', 'Codeset', 'Section'])
    expect(tables.filter((t) => t.header[2] === 'Codeset')).toHaveLength(1)
    expect(rowFor(services, '12')).toMatchObject({
      Description: 'Home',
      Codeset: 'POS',
      Section: 'Activities of Daily Living (ADL) Services',
    })
    // Page 505 starts with ICD-10-PCS codes: not a header. (The fixture skips page 501, where
    // the SUD section starts, so the rows stay in the section page 466 started.)
    expect(rowFor(services, 'HZ48ZZZ')).toMatchObject({
      Description: 'Group Counseling',
      Codeset: 'ICD-10-PCS',
      Section: 'Activities of Daily Living (ADL) Services',
    })
    // T1012 sits right above the next heading.
    expect(rowFor(services, 'T1012')).toMatchObject({
      Description: 'Alcohol and/or substance abuse services, skills development',
      Section: 'Activities of Daily Living (ADL) Services',
    })
    expect(rowFor(services, '110')?.['Section']).toBe('Other Specialized Services')
  })
})

describe('Georgia, December 2026 reissue', () => {
  it('Attachment A: joins a code that wraps inside its narrow cell ("C50.01" / "1")', () => {
    const { tables } = read(gaA2612)
    expect(tables).toHaveLength(1)
    const table = tables[0]
    expect(rowFor(table, 'C50.011')).toEqual({
      Code: 'C50.011',
      'Code Type': 'ICD-10-CM',
      Description: 'Malignant neoplasm of nipple and areola, right female breast',
      'Yes/ No': 'Yes',
      Rationale: 'Malignant neoplasm - advanced illness indicator',
    })
    // Neither half stays a row of its own: "C50.01" is a real (parent) code.
    const codes = column(table, 'Code')
    expect(codes.filter((c) => !/^[A-Z]\d[0-9A-Z](\.[0-9A-Z]{1,4})?$/.test(c))).toEqual([])
    expect(codes).not.toContain('C50.01')
    expect(new Set(column(table, 'Code Type'))).toEqual(new Set(['ICD-10-CM']))
  })

  it('Attachment B: one table, though a first row shares the header line or its font', () => {
    const { tables } = read(gaB2612)
    expect(tables.map((t) => t.header)).toEqual([
      ['Code', 'Code Type', 'Description', 'Yes/ No', 'Rationale'],
    ])
    const table = tables[0]
    // Page 73: the first row is printed in the header's font, its rationale starts under it.
    expect(rowFor(table, 'F71')).toMatchObject({
      Description: 'Moderate intellectual disabilities',
      Rationale: 'Moderate intellectual disability - requires substantial support for daily living',
    })
    // Page 145: the same, with the description wrapped too.
    expect(rowFor(table, 'H32')).toMatchObject({
      Description: 'Chorioretinal disorders in diseases classified elsewhere',
      Rationale:
        'Chorioretinal disorders in systemic disease - indicates underlying condition affecting vision',
    })
    // Page 182: the first rationale line is on the header's own line.
    expect(rowFor(table, 'L12.1')?.['Rationale']).toBe(
      'Cicatricial pemphigoid - autoimmune blistering disease, can cause scarring, blindness, airway compromise',
    )
  })

  it('Attachment B: keeps a line-end hyphen and a cell printed as two runs in their column', () => {
    const table = read(gaB2612).tables[0]
    expect(rowFor(table, 'T37.1X2A')).toMatchObject({
      Description: 'Poisoning by antimycobacterial drugs, intentional self-harm, initial encounter',
      'Yes/ No': 'Yes',
    })
    // Page 303 prints "ICD-1" and "0-CM" as two touching runs.
    expect(rowFor(table, 'T31.66')).toMatchObject({
      'Code Type': 'ICD-10-CM',
      Description: 'Burns involving 60-69% of body surface with 60-69% third degree burns',
      'Yes/ No': 'Yes',
    })
    // Page 145 writes "yes" in lower case.
    expect(new Set(column(table, 'Yes/ No'))).toEqual(new Set(['Yes', 'yes']))
    expect(new Set(column(table, 'Code Type'))).toEqual(new Set(['ICD-10-CM']))
  })
})

describe('Montana, December 2026 (header on three lines, rows centred on the code)', () => {
  const { tables, wrap } = read(mt2612)
  const table = tables[0]

  it('reads the label printed above and below the header line as a column of its own', () => {
    expect(tables).toHaveLength(1)
    expect(table?.header).toEqual([
      'Medically Frail IFC Category',
      'Condition Name',
      'Code',
      'Code Name',
    ])
    expect(rowFor(table, 'H54.0')).toEqual({
      'Medically Frail IFC Category': 'Blind/Disabled',
      'Condition Name': 'Blindness/Severe visual impairment',
      Code: 'H54.0',
      'Code Name': 'Blindness, both eyes',
    })
  })

  it('joins the lines above and below the code line into one row', () => {
    expect(wrap).toBe('center')
    expect(rowFor(table, 'F06.X')?.['Condition Name']).toBe(
      'Other non-mood psychotic disorders (brief psychotic, shared psychotic, other)',
    )
    expect(rowFor(table, 'B18.0')).toEqual({
      'Medically Frail IFC Category': 'SCMC',
      'Condition Name':
        'Viral hepatitis (chronic hepatitis B, C, and other chronic viral hepatitis)',
      Code: 'B18.0',
      'Code Name': 'Chronic viral hepatitis B with delta-agent',
    })
    expect(rowFor(table, 'C18')?.['Condition Name']).toBe('Cancer')
    expect(table?.rows.filter((r) => r.cells[2] === '')).toEqual([])
  })

  it('joins a range wrapped in its code cell, centred too (page 4)', () => {
    expect(rowFor(table, 'L89.500-L89.529')).toEqual({
      'Medically Frail IFC Category': 'SCMC',
      'Condition Name': 'Pressure ulcers',
      Code: 'L89.500-L89.529',
      'Code Name': 'Pressure ulcer of ankle (right/left/unspecified, all stages)',
    })
  })
})

describe('Nevada (two header cells in one run; long descriptions)', () => {
  const { tables } = read(nv)
  const table = tables[0]

  it('splits the header run where the data starts a column', () => {
    expect(tables.map((t) => t.header)).toEqual([
      [
        'Description',
        'Code',
        'Code Designation',
        'Medical Frailty Category',
        'Code System / Code Type',
      ],
    ])
    expect(rowFor(table, 'F20.0')).toEqual({
      Description: 'Paranoid schizophrenia',
      Code: 'F20.0',
      'Code Designation': '0',
      'Medical Frailty Category': 'Disabling Mental Disorder',
      'Code System / Code Type': 'ICD-10-CM Diagnosis Code',
    })
  })

  it('keeps every page in the same columns (pages 3 and 41)', () => {
    expect(rowFor(table, 'S22.9')).toEqual({
      Description: 'Fracture of bony thorax, unspecified',
      Code: 'S22.9',
      'Code Designation': '0',
      'Medical Frailty Category': 'Physical Intellectual or Developmental Disability',
      'Code System / Code Type': 'ICD-10-CM Diagnosis Code',
    })
    expect(rowFor(table, '28420')?.['Code Designation']).toBe('0')
    expect(rowFor(table, 'J15')?.['Medical Frailty Category']).toBe(
      'Serious or Complex Medical Condition',
    )
    expect(new Set(column(table, 'Code Designation'))).toEqual(new Set(['0', '1']))
  })
})

describe('Maine (Excel columns centred, text wrapped above and below the code)', () => {
  const { tables } = read(me)
  const codeTables = tables.filter((t) => t.name !== 'Page 2')
  const table = codeTables[0]

  it('reads every section as one table under the header, skipping the note above it (CPT)', () => {
    expect(codeTables.map((t) => [t.name, t.header])).toEqual([
      ['Pages 3–90', ['Code', 'Code Type', 'Description', 'Category']],
    ])
    expect(table?.rows.filter((r) => r.cells[0] === '')).toEqual([])
  })

  it('places centred cells in their columns', () => {
    expect(rowFor(table, 'A15.*')).toEqual({
      Code: 'A15.*',
      'Code Type': 'ICD-10-CM',
      Description: 'Respiratory tuberculosis, bacteriologically confirmed',
      Category: 'Serious or Complex Medical Condition',
    })
    // Page 6: codes of 6 and 7 characters start at different x.
    expect(rowFor(table, 'D05.82')?.['Description']).toBe(
      'Other specified type of carcinoma in situ of left breast',
    )
    expect(rowFor(table, 'D07.0')?.['Description']).toBe('Carcinoma in situ of endometrium')
    expect(new Set(column(table, 'Category')).has('Serious or Complex Medical Condition')).toBe(
      true,
    )
    expect(
      column(table, 'Category').filter(
        (c) => !/^(Serious|Physical|Substance|Disabling|Blind)/.test(c),
      ),
    ).toEqual([])
  })

  it('joins descriptions wrapped above and below the code (HCPCS, CPT)', () => {
    expect(rowFor(table, 'E0431')?.['Description']).toBe(
      'Portable gaseous oxygen system, rental; includes portable container, regulator, flowmeter, humidifier, cannula or mask, and tubing',
    )
    expect(rowFor(table, '19294')).toEqual({
      Code: '19294',
      'Code Type': 'CPT',
      Description:
        'Preparation of tumor cavity, with placement of radiation therapy applicator for intraoperative radiation therapy, concurrent with partial mastectomy',
      Category: 'Serious or Complex Medical Condition',
    })
  })
})

describe('Utah (descriptions centred on the code)', () => {
  const { tables, wrap } = read(utCentred)
  const diagnoses = tables.find((t) => t.header[0] === 'Code')

  it('gives the line above and the line below the code to the same row', () => {
    expect(wrap).toBe('center')
    expect(rowFor(diagnoses, 'F0150')?.['Description']).toBe(
      'VASCULAR DEMENTIA, UNSPECIFIED SEVERITY, WITHOUT BEHAVIORAL DISTURBANCE, PSYCHOTIC DISTURBANCE, MOOD',
    )
    expect(rowFor(diagnoses, 'F0151')?.['Description']).toBe(
      'Vascular dementia, unspecified severity, with behavioral disturbance',
    )
    expect(rowFor(diagnoses, 'F01A18')?.['Description']).toBe(
      'VASCULAR DEMENTIA, MILD, WITH OTHER BEHAVIORAL DISTURBANCE',
    )
    expect(rowFor(diagnoses, 'F0280')?.['Description']).toBe(
      'DEMENTIA IN OTHER DISEASES CLASSIFIED ELSEWHERE, UNSPECIFIED SEVERITY, WITHOUT BEHAVIORAL DISTURBANC',
    )
  })
})
