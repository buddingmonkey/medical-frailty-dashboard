# State sources

One section per state. Record every source document, its date, its layout quirks and the
state's own category list. When a state reissues its list, add the new document here with the
date; never delete the old entry.

Seed files were reviewed on 2026-11-01 with `pdftotext -layout`.

## Georgia (GA)

| Document | Pages | Notes |
| --- | --- | --- |
| Attachment A | 87 | ~1,700 ICD-10-CM rows |
| Attachment B | 258 | ~4,500 ICD-10-CM rows |

- **Source** (project lead, 2026-11-03): DCH's public notices page,
  https://dch.georgia.gov/meetings-notices/public-notices, under "Medicaid Community
  Engagement Requirement for Certain Adults Public Notice" (**posted 2026-07-09**; a state plan
  amendment, effective 2027-01-01 on CMS approval; public comment call 2026-07-14). Files:
  [notice](https://dch.georgia.gov/document/document/medicaid-community-engagement-requirement-certain-adults-public-notice/download)
  (7 pages), [Attachment A](https://dch.georgia.gov/document/document/attachment/download),
  [Attachment B](https://dch.georgia.gov/document/document/attachment-b/download). PDF creation
  date 2026-07-06 for all three. The A and B downloaded 2026-11-03 are byte-identical to the
  files we loaded (SHA-256 A `2635ffa7…ab41b4`, B `54f10d89…2b0b176cd1bee`).
- The notice says: A "contains the list of health conditions and diagnoses that satisfy the
  criteria for medical frailty"; B "contains a listing of conditions that may meet the criteria
  for medical frailty if combined with certain diagnosis", and DCH "will develop a policy and
  process" for B. Both lists "will be revised on an ongoing basis". This confirms the two tiers.
- ~~Open: the HIV diagnoses the Board added in 2026-08 (below) postdate these July files.~~
  **Answered** by the December 2026 files: `B20`, `B97` and `Z21` are now on B (see "December
  2026 update" below).
- Columns: `Code | Code Type | Description | Yes/ No | Rationale`. Every row reviewed so far is
  "Yes". Keep `yes_no` and `rationale` in `attributes_json`. If a later file has "No" rows,
  they are **not** frail codes. Do not publish them as included (add an ingestion check).
- Codes are dotted (`F10.26`) and sometimes parent categories (`F01`, `F10`). Letters can
  sit anywhere after the first digit (`C7A.010`, `C96.Z`, `F03.A2`, `M35.0B`), and 7th-character
  placeholders (`S06.2X0A`, `T84.50XA`) are exact codes. No wildcards or ranges in
  Attachment A (profiled 2026-11-01, 1,684 codes).
- **Against ICD-10-CM FY2027** (2026-11-01, July files; December adds `B21`): A has 1 code CMS
  does not list (`G41`), B has 3
  (`R57.2`, `T52.8X2A`, `T52.8X2S`). `G41` and `R57.2` exist in WHO ICD-10 but not in
  ICD-10-CM. A lists 42 header (non-billable) codes and B 114, probably meaning the whole
  category.
- The header row repeats on every page; skip repeated headers.
- **A and B are two tiers** (user, 2026-11-01). Source page:
  https://pathways.georgia.gov/hr-1-changes-pathways (A: "satisfy the criteria"; B: "may
  meet the criteria ... if combined with certain diagnoses or documentation"). B list URL per
  research: dch.georgia.gov/document/document/medical-frailty-list-schedule-b0. Load both into
  one version with `tier` = "Attachment A" / "Attachment B". The Board added some HIV
  diagnoses in 2026-08 (The Current, 2026-08-14).
- **Attachment B page 60** ends with a row that has no code: "Nonsuicidal self-harm" (Yes,
  "Intentional self-harm - indicates severe psychiatric vulnerability"). Probably `R45.88`;
  ask the state. The PDF adapter keeps it as a row without a code (2026-11-02).
- PDF layout (2026-11-02): columns shift between pages, the header repeats on some pages only,
  page 151 centers its codes, and wrapped text sits above the code line (bottom-aligned).
- **Review against the CMS lists** (2026-11-02, Attachment A): `G41` is the only code CMS does
  not list; the 74 bare categories (`F01`, `F20`, ...) need the whole-category question.
- Georgia has no category column; the user will map categories (likely per ICD chapter, as for
  Nebraska) or use the rationale text as a hint.

### December 2026 update

Profiled 2026-12-16 and compared with the July files row by row.

| Document | Pages | Notes |
| --- | --- | --- |
| [Medical Frailty List Schedule A](https://dch.georgia.gov/document/document/medical-frailty-list-schedule-r1/download) | 100 | 1,687 rows, 1,652 distinct codes (July: 1,686 / 1,659). SHA-256 `9f3d206c…16e6d` |
| [Medical Frailty List Schedule B](https://dch.georgia.gov/document/document/medical-frailty-list-schedule-b0/download) | 309 | 4,491 rows, 4,392 distinct codes (July: 4,488 / 4,389). SHA-256 `b7f49859…7e0e1e` |

- **No printed date.** No title block, date or footnote on any page, and the PDFs carry no
  creation date. The posting date is not known (ask the project lead). Same columns as July;
  still ICD-10-CM only, no category column, every row "Yes" (or "yes"); still two tiers in the
  pathways page's words.
- **Added:** A `B21` "HIV disease resulting in malignant neoplasms" (a WHO ICD-10 code, not in
  ICD-10-CM, so A now has 2 codes CMS does not list: `G41`, `B21`). B `B20`, `B97`, `Z21`, all
  with a blank rationale. In ICD-10-CM `B97` is the non-billable category "Viral agents as the
  cause of diseases classified elsewhere"; HIV-2 is `B97.35`. Nothing else was added, removed or
  moved between A and B.
- **Lost to clipping, not policy (likely):** the new print has narrower columns, and Excel cut
  text at the row height in the PDF itself. 11 codes `C7A.010`–`C7A.098` print as `C7A.01`,
  `C7A.02`, `C7A.09`; their descriptions still name the exact site. Keep the July codes or ask
  DCH. About 270 rationales (A 37, B 231) and some descriptions (`F03.B3`, `Z14.02`) are cut short.
- **Rationales rewritten:** A 16 (`G10`, `G20`, `G21`, `G35`, `G71.0x`, `I27.2x`, `N18.5`,
  `N18.6` ...), B about 30 (delirium, sickle cell, `E43` now "Severe malnutrition").
- Unchanged: the wildcards (A `I46.x`; B `A15.x`, `A17.x`–`A19.x`), the CMS-unlisted B codes,
  and the codeless "Nonsuicidal self-harm" row (now B page 72). Repeats: A 30 codes (11 from
  clipping), B 99; separate entries, as before.
- **"Significant impairment" language: not confirmed.** The project lead said Georgia updated
  its lists to eliminate it. Neither the July nor the December files contain "significantly
  impair" or "significant impairment" (0 hits in all four PDFs). The saved pathways page
  (modified 2026-10-02) still says "significantly impair their ability to comply", has no note
  about the court ruling, and adds "ADA accessible versions of Attachment A and B are
  forthcoming." Find a source before the site says so.
- **Reader problems, fixed 2026-12-16:** in A, 67 seven-character codes wrapped inside the Code
  cell (`C50.01` + `1`) and would have loaded as the parent code; B split into 10 tables where
  the first row's wrapped text joined the header (pages 73, 145, 182, 232, 235); a line-end
  hyphen moved to Yes/No on 46 rows; page 303 of B misplaced columns on 11 rows. Now A reads
  1,687 rows with every wrapped code joined, and B reads 4,491 rows as one table. Still for
  review: the 11 `C7A` codes Georgia's own print cuts short.
- **December 2026 files loaded** on production 2026-12-19 as version 2 (6,050 entries): 4 codes added (`B20`, `B21`, `B97`, `Z21`), none removed, 89 descriptions reworded. The 11 `C7A.0x` codes Georgia's print cuts short were restored to the codes their descriptions name.

## Louisiana (LA)

| Document | Pages | Notes |
| --- | --- | --- |
| `Lousiana Codes-20260721.pdf` (printed from `HR1-Codes.xlsx`) | 73 | Dated 2026-07-21 by filename |

- The original is an Excel file, but LDH does not publish it (search, 2026-11-01): the
  [work requirements page](https://ldh.la.gov/Medicaid/work-requirements) links only notices,
  flyers, a fact sheet and a glossary (latest 2026-08-27). Source URL of our PDF: unknown.
  Parse the PDF; request the .xlsx from LDH if parsing proves unreliable.
- **How we got it:** by email from Louisiana's Medicaid agency (project lead, 2026-11-02). It
  is not on a public page, so the site cites the document and has no source link.
- Columns: `Category | Sub-Category | Group | Code Designation | Description | Code`. The code
  is the **last** column.
- Categories: SMI, SUD, IDD, Cancer, Severe diabetes, Severe neurological, Infectious
  disease, Immunodeficiency, Autoimmune, Transplant or ..., Temporary disabling, Miscellaneous.
- Sub-categories mix code systems: Primary Diagnosis, Secondary Diagnosis (Confirmatory),
  Service, Tier 1 / Tier 2 Service Code (CPT), Pharmacy, Revenue Codes, Encounter, Supporting.
  Pharmacy and revenue rows need their own code systems (`ndc`/drug class, `revenue`).
- "Code Designation" is 0/1/2, meaning unknown (open question). Store raw. It is **not** a
  code-system flag. Cross-tab of the PDF text (2026-11-01, sub-category × designation → rows):
  Primary Diagnosis 0 → 566, 1 → 239 (`F29`, `F41.*-F42.*`), 2 → 27 (`Z48.810`);
  Service 0 → 437, 1 → 21, 2 → 86; Tier 1 Service Code 0 → 205, 2 → 193;
  Tier 2 Service Code 2 → 266 (all); Pharmacy 0 → 60, 2 → 81. A guess to check with LDH: it
  may mark how a code qualifies (alone, time-limited, or only with another code), since every
  Tier 2 service code is a 2.
- **Likely meaning (strong evidence, not confirmed by LDH):** SHVS/Manatt (2026-09-11,
  https://shvs.org/resources/cms-releases-new-information-on-operationalizing-medicaid-work-reporting-requirements-medical-frailty-exclusion/)
  reports that Louisiana uses three kinds of code: codes that establish frailty on their own,
  diagnoses that need a supporting code, and codes that serve as supplemental evidence; any
  supporting code counts, it does not have to be linked to the diagnosis. That maps to
  **0 = qualifies alone, 1 = needs a supporting code, 2 = supporting evidence only**, and fits
  the data: every Tier 2 service code (e.g. physical therapy `97112`) is 2; inpatient revenue
  codes (`0100`, a hospitalization, SHVS's own example of supporting evidence) are 2;
  unspecified psychosis `F29` and anxiety `F41.*-F42.*` are 1; aftercare `Z48.810` is 2.
  One poor fit: 21 *service* codes are 1 ("needs support" reads like a diagnosis rule).
  Store the raw value, map it to `qualification` (see `docs/data-model.md`), and label the
  mapping "inferred" on the site until LDH confirms it.
- More code patterns: `Z89.*` and `Z34.*` (asterisk wildcard), `F41.*-F42.*` (wildcard
  range), `J7500-J7599` (HCPCS range), 3- and 4-digit revenue codes (`912`, `0100`).
- Other sub-categories seen: "Pregnancy Status & ...", "Encounter", "Supporting",
  "Secondary Diagnosis General".
- Descriptions wrap onto several lines; the code sits on the first line.
- **PDF layout** (2026-11-02): header only on page 1, on two lines ("Code / Designation"),
  centered over left-aligned data. The printer joined close cells into one text run ("… 5HT M
  H7X", "0 Bronchiectasis"), and descriptions overflow under the code column (clipped on
  paper, full text in the PDF). Read by the adapter: 2,526 rows; sub-category × designation
  counts are higher than the earlier `pdftotext` profile above (e.g. Primary Diagnosis 0 → 656,
  1 → 253, 2 → 28), which missed wrapped rows. Two rows have no designation in the source
  (`96414`, `E08.621-E08.622`).
- **Code shapes in the PDF** (profiled 2026-11-01, 2,117 codes): 5-digit CPT (666), HCPCS
  letter + 4 digits (481), dotted ICD-10-CM (~520), 3-character categories (182), revenue
  codes of 3 or 4 digits (117), wildcards `I63.*`, `S06.2*`, `D89.81*` (~55), and single
  ranges `F41.*-F42.*`, `J7500-J7599`, `D80-D83`, `M30-M31.*`, `E08.621-E08.622`.
- **Review against the CMS lists** (2026-11-02): over 50 rows are not in their system's CMS
  list: the drug classes (`H2G`, `H7P`, ...; read as ICD-10-CM categories until the admin sets
  Drug class for them) and WHO-style codes like `F30.0`. 322 rows need a decision, nearly all
  bare categories.
- **Pharmacy rows** hold HCPCS drug codes (`J1630` haloperidol) and 3-character drug class codes
  (`H2G` "ANTIPSYCHOTICS,PHENOTHIAZINES", `H7P`, `ZAF`; 67 rows). The class codes look like
  First Databank HIC3 classes (not confirmed). They share a shape with ICD-10-CM categories,
  so ingestion sets code system `drug_class` for the Pharmacy sub-category.
- **Against ICD-10-CM FY2027** (2026-11-01, 647 dotted exact codes): 12 are not in ICD-10-CM
  (1.9%), e.g. `F30.0`, `M23.1`, `O75.7`, `R57.2`, `S06.7`; several look like WHO ICD-10 codes.
  189 are header (non-billable) codes.
- **MS-DRGs read as revenue codes** (fixed 2026-12-19): the PDF has no code-system column, so
  its 3-digit MS-DRGs were stored as revenue codes (`054` shown as `0054`). Version 2 (copied
  from version 1 and edited) sets these 30 to MS-DRG, judged by their DRG titles: `054`, `055`,
  `064`–`066`, `163`–`168`, `582`–`585`, `652`–`654`, `682`–`686`, `820`–`822`, `837`–`840`.
- **Drug numbers read as revenue codes** (fixed 2026-12-19, version 3): 10 Pharmacy rows with
  4-digit numbers and drug names (`1628` prochlorperazine, `1660`–`1662` haloperidol, `1875`
  naltrexone, `4080`–`4086` TB drugs) were stored as revenue codes. Nevada's list, built on
  Louisiana's template, labels `1628`, `1660`–`1662` and `1875` "FDB MedID" with the same drug
  names, so all 10 are now FDB MedID. For `4080`–`4086` that is our inference from the same
  section and shape; LDH has not said.

## Indiana (IN)

| Document | Pages | Notes |
| --- | --- | --- |
| [Indiana Medicaid Medical Frailty](https://www.in.gov/fssa/hip/hip-work-requirements/medical-frailty) (FSSA, HIP work requirements) | Web page | `dcterms.modified` 2026-11-04. The code list is **HTML tables on the page**: no PDF or Excel. Sent by an advocate on 2026-11-13 |

- **Three tiers.** Tier 1 "Diagnosis-Based": the page says its tables list ICD diagnoses
  that "may qualify independently". Tier 2 "Evidence-Based": a diagnosis **plus**
  utilization evidence (treatment, medication, DME, setting, repeated services). Tier 3:
  individual clinical review by State staff. **Only Tier 1 has codes.** Tier 2 is described
  by federal category, with no CPT, HCPCS or DME codes published.
- Behavioral health diagnoses on their own are **not** Tier 1 (the page says so). They go
  through Tier 2. The F-chapter Tier 1 codes are substance use disorders plus a few
  intellectual disability codes.
- **Tables:** 21, one per ICD-10 chapter. Columns: `Diagnosis code | Description |
  High-level condition | Federal category`. Codes have **no dots** (`C9021`). 159 high-level
  conditions, kept as published (including the typo "Acohol-Related Disorders"). The federal
  category is the state's own: one of the five, and 3 rows name two, separated by "; ".
- **The counts on the page do not match its tables.** The index says 4,288 codes (F chapter
  430, R chapter 121). The tables hold 4,250 unique codes (F 393, R 120). Checked against the
  raw HTML (2026-11-13), so the parser is not dropping rows.
- **Every code is in ICD-10-CM FY2027.** All 28 bare 3-character codes (`C61`, `F71`) are
  billable codes with no children. The page says inclusion is code-specific ("only the codes
  shown in the tables are included"), so they are loaded as "this code only".
- **Loading it** (local, 2026-11-13; no AI needed): the HTML tables convert to CSV
  mechanically. The admin upload takes PDF, xlsx, CSV, JSON or text, not HTML. The CSV was
  stored as the source file, with the page URL and 2026-11-04 as the citation. Read and map:
  Code, Description, Category = High-level condition, Federal category = **Federal category
  (the state's own)** (first load: Notes, before that role existed), Tier "Tier 1" for every
  row, Enough by itself (stated by the state). Review: 99 undotted codes that are
  also valid HCPCS shapes (`C9021`) were set to ICD-10-CM, plus the 28 bare categories to
  "this code only". After that, 4,250 of 4,250 rows were ready, 0 were not in the CMS lists,
  and the draft checks passed with nothing blocking.
- **After publishing** the first load, the automatic federal guesses left 2,319 entries "Not
  yet classified", because the guess works from category names and the 159 condition names
  rarely match. The site now reads the state's own federal category (role "Federal category
  (the state's own)", 2026-11-13): open the stored CSV again in Read and map (the same file is not
  uploaded twice), map "Federal category" to that role and publish. Every entry then counts under the category Indiana names, shown as "Stated by the
  state".

## Montana (MT)

| Document | Pages | Notes |
| --- | --- | --- |
| [DPHHS Medically Frail Condition List](https://dphhs.mt.gov/assets/medicaidchanges/DPHHSMedicallyFrailCodeList_092926.pdf) | 8 | "Updated as of September 29, 2026", ~310 rows |

The bullets below describe the **September list**. Tiers, the "Impact on Ability to Work"
category and the truncated ranges are gone in the December list (see "December 2026 update").

- Columns: `Category (tier) | Category | Condition Name | Code | Code Name`.
- Tiers (September only): "Tier 1 - DPHHS Approved Condition", "Tier 2 - Frailty Indicators".
- Categories: SCMC (serious/complex medical condition), SUD, DMD (disabling mental disorder),
  SID-SDD-SPD (intellectual/developmental/physical disability), B (likely blind), and Tier 2
  "Impact on Ability to Work" (September only).
- Wildcards: `C34.x`, `K70.X`, `D57.0X`, `Q90.x`, `Z89.x`.
- Truncated ranges (September only; complete in December): `L89.500-L89` (the PDF cuts the
  column). The review (2026-11-02) shows 3 rows that cannot be read and 37 bare categories to
  decide; every exact code is in the CMS lists.
- The same code can appear under several condition names (`Z74.09` three times). These are
  separate entries, not duplicates.
- **PDF layout** (2026-11-02): title lines and a "Medically Frail IFC" line above the header,
  header only on page 1, and mixed alignment: on pages 3–4 the code is on the top line of its
  row and the tier/category on the bottom line; on page 2 the code is on the bottom line with
  the name wrapped above. 314 rows.

### December 2026 update

| Document | Pages | Notes |
| --- | --- | --- |
| [DPHHS Medically Frail Condition List](https://dphhs.mt.gov/assets/medicaidchanges/DPHHSMedicallyFrailCodeList_092926.pdf) (same URL) | 7 | Printed **"Updated as of December 7, 2026"**; the file name still says 092926. PDF created 2026-12-07. SHA-256 `1e39ba1c…0be5f` |

- **Tiers removed.** Columns are now `IFC Category | Condition Name | Code | Code Name`; the word
  "Tier" does not appear. The 44 former Tier 2 rows ("Impact on Ability to Work": gangrene,
  pressure ulcers, falls, debility, device dependence ...) stay, now under SCMC with their
  condition names. That category is gone. This matches dropping the vacated "ability to comply"
  element.
- **Ranges complete:** `L89.500-L89.529`, `L89.610-L89.619`, `L89.620-L89.629` (the code cell now
  wraps onto two lines). No code was added or removed; 314 rows, 312 entries (`Z74.09` three
  times under different condition names).
- Codes: all ICD-10-CM, dotted. 246 exact (all in FY2027; 41 headers), 37 bare 3-character
  codes, 26 `x` wildcards (same as September), 3 ranges.
- Categories: SCMC 192, SUD 54, DMD 36, SID-SDD-SPD 20, **Blind/Disabled** 9 (was "B"), and
  `SID-SDD-SPD, SCMC` on 3 rows (`E84.0`, `E84.19`, `E84.8`). Each maps to one federal category.
- **Qualification** (DPHHS page): "at least one Medicaid claim with a matching code from the
  DPHHS Medically Frail Condition List in the past twelve months"; "Individuals with one or more
  of these conditions qualify". Every row is enough by itself (the state says so). The 12-month
  lookback goes in the source notes only (project lead, 2026-12-16).
- The DPHHS page (fetched 2026-12-16) cites *Massachusetts v. Oz* and says "Updated Medically
  Frail CE Appendices to reflect the court's ruling will be published shortly." One code name
  still reads "Spina bifida with significant impairment" (`Q05.x`).
- **Reader problems, fixed 2026-12-16:** the reader got 3 columns and 502 rows for 314 ("IFC
  Category" prints one line below the other header words; rows are vertically centered). It now
  reads 4 columns and 314 rows, none unreadable.
- **December 7, 2026 list loaded** on production 2026-12-19 as version 3: 314 entries, all enough by itself, stated. Categories now Blind/Disabled, DMD, SCMC, SID-SDD-SPD, "SID-SDD-SPD, SCMC" and SUD; "B" and "Impact on Ability to Work" are gone. Watch item: updated appendices.

## Nebraska (NE)

| Document | Pages | Notes |
| --- | --- | --- |
| [Medically Frail and SUD Conditions Index](https://dhhs.ne.gov/Documents/Nebraska%20Medicaid%20Work%20Requirements%20-%20Medically%20Frail%20and%20SUD%20Conditions.pdf) | 295 | ICD-10-CM by chapter, then a CPT/HCPCS section |
| [Medically Frail and SUD Treatment Program Exemptions Process](https://dhhs.ne.gov/Documents/NE%20MWR%20-%20Medically%20Frail%20and%20SUD%20Treatment%20Program%20Exemptions.pdf) | 3 | Process doc, updated 2026-09-14. Claims reviewed ~90 days before renewal |
| [Work Requirements page](https://dhhs.ne.gov/Pages/WorkRequirements.aspx) | | Landing page linking both |

- ICD codes have **no dots** (`A0103`) except wildcards (`A15.x`).
- **As a draft** (2026-11-02): both tables of the PDF go to one draft as two parts: 8,146
  ICD-10-CM entries (pages 2–294) and 37 from page 295 (28 CPT, 8 HCPCS, 1 ICD). The contents
  page names Nebraska, so the state-name check sees it. Checks: 102 rows with open flags
  (confirm), 1 duplicate.
- PDF layout (2026-11-02): page 1 is a contents page; each page has a chapter title, the header
  and a "Page n of 295" footer. 8,146 ICD rows (pages 2–294) and 27 CPT/HCPCS rows (page 295).
  `E09.349,` has a stray trailing comma in the source.
- **Review against the CMS lists** (2026-11-02, 8,146 rows): the lookup settles "ICD-10-CM or
  HCPCS?" for all but 57 undotted codes, which neither list has (e.g. `A5055`). 12 codes are not
  in ICD-10-CM FY2027, e.g. `C6412`, `H4219`, `T404X1A`–`T404X3A` (FY2027 split `T40.4`), and
  `R57.2`.
- Grouped only by ICD-10 chapter; no frailty categories (see `docs/ingestion.md`,
  "Category auto-mapping").
- The CPT/HCPCS section uses ranges with en-dashes (`32851–32854`), hyphens, "and" lists
  (`33230 and 33240`), comma lists across lines (`T2042, X2042, T2043, ...`) and multi-range
  lines (`E1037-E1224 and E1229-E1295`). The normalizer must split these into separate entries.
- **December 2026 update** (file created 2026-12-15, same URL; "December 2026" in each footer, no
  full date, so the stored file has no date). Stored on production and loaded as **version 2**
  on 2026-12-19:
  - 321 pages. One table now, with **Tier** (1 or 2) and **Condition title** (the ICD chapter)
    columns. The file no longer names Nebraska, so the state-name check stays quiet.
  - 690 ICD-10-CM codes added (mostly `S06`, `T71`, `S02`, `C44`; 28 of them Tier 1); `C6412`
    (a typo) removed; the CPT/HCPCS section unchanged. 8,871 entries: 826 Tier 1, 8,045 Tier 2.
  - The process PDF (updated December 2026) defines the tiers: Tier 1 is "sufficient"; Tier 2
    needs "additional claims evidence" in the preceding 12 months. Loaded as Tier 1 → enough by
    itself, Tier 2 → needs another code or documentation, both stated by the state. The 12-month
    lookback is a source note only.
  - 11 code cells say "(only need 1 claim)". Six are Tier 1 (`O98711`–`O9873`). Five are Tier 2
    Z codes (`Z51.5`, `Z74.01`, `Z95.811`, `Z95.812`, `Z99.3`): kept as Tier 2, needs another code
    (project lead, 2026-12-19); the note stays in the description.
  - Condition title stays on Ignore (only the chapter), so "(no category)" keeps its mapping.
  - **Reader gap:** page 321 (CPT/HCPCS) has a header with one cell fewer, so every cell moves one
    column right and right-aligned codes join the row above. Its 17 rows were dropped and the 27
    lines pasted as a table (part "Pasted table", 37 entries). `SS064X0` (a typo; `S064X0` is on
    its own row) was dropped.
  - Neither PDF mentions "significant impairment" or the court ruling.
  - The reader reads page 321 correctly since the 2026-12-19 fix (codes at the right edge of the
    code cell no longer take the empty "Condition title" column's place).

## Connecticut (CT)

| Document | Pages | Notes |
| --- | --- | --- |
| [Medical Frailty Code List](https://portal.ct.gov/dss/-/media/departments-and-agencies/dss/hr1-partner-toolkit/medical-frailty-code-list-2026_11_09.xlsx) (DSS, HR1 partner toolkit) | xlsx, 1 sheet | "HUSKY D Work Requirements Medical Frailty Exclusion Code List", **"DRAFT Revision Date: November 4, 2026"**, effective 2027-01-01. File name dated 2026-11-09. Sent by the project lead on 2026-11-21. SHA-256 `2a73206c…41a6ff87` |

- **A state draft.** The project lead decided (2026-11-21) to publish it, with the source
  details saying it is the state's draft effective 2027-01-01, and a watch date to look for
  a final version.
- **Layout:** one sheet, "Medical Frailty Condition Codes". Column A is empty. Rows 2–13 are a
  title block (merged B:D title lines, then prose citing 42 CFR 435.554(c)(5)(ii) and listing
  the code types). Row 15 is the header `Code Type | Code | Code Description`; data starts at
  row 16. The parser used to take the first non-empty row as the header; it now looks for the
  row with a code column (2026-11-21).
- **6,083 rows, no duplicates, no ranges or wildcards:** 5,684 `ICD-10` (all ICD-10-CM,
  dotted, no PCS despite the prose), 374 `NDC`, 25 `HCPCS`. All codes are stored as text, so
  the NDCs keep their leading zeros (11 digits, no hyphens). NDC descriptions are drug names
  padded with trailing spaces.
- **No categories.** NDC and HCPCS rows are all addiction treatment (buprenorphine,
  naloxone combinations, naltrexone, disulfiram, acamprosate; opioid treatment program G
  codes, H0020, J0570–J0592). The ICD-10-CM codes get suggestions by code; NDC and HCPCS take
  a per-state override by code system (project lead, 2026-11-21).
- **Against the CMS lists** (FY2027, 2026-11-21): every HCPCS code is present. 64 ICD-10-CM
  codes are not in FY2027, all retired in earlier years: `S06.0X2S`–`S06.9X8S` (the old
  loss-of-consciousness 7th-character set), `T40.4X1A`–`T40.4X5S` and `T40.7X1A`, `I60.20`–
  `I60.22`, `H40.11X2`, `H40.11X3`. 90 listed codes have children in FY2027, including the
  bare `F42`, `F53`, `F78`, `G20` and `G35`. For 84 of the 90, the list also names some of the
  children, so "this code only" or "with children" is a review decision per code.
- **Loaded on production** by the project lead on 2026-11-22 (version 1), after `v0.12.0`
  added migration 0018. Checked on production 2026-11-23 through the browser:
  - 6,083 entries: 5,684 ICD-10-CM, 25 HCPCS, 374 NDC; all "Enough by itself". Source title
    "Medical Frailty Code List (state draft, effective 2027-01-01)", state's date 2026-11-04.
  - Overrides by code system: NDC and HCPCS → Substance use disorder (set 2026-11-22). Federal
    counts: blind or disabled 3,408, substance use disorder 3,914, disabling mental disorder
    3,708, physical/IDD/ADL 3,527, serious or complex medical 5,140 (an entry can count under
    several). All shown as reviewed.
  - Most similar lists: Nebraska 0.40, Georgia 0.39, Indiana 0.27, Louisiana 0.23, Montana 0.13.
  - `/codes/ndc/00054-0176-13` lists Connecticut; `/codes/ndc/00054017613` redirects to it;
    code search finds the NDC typed either way.
  - Watch item "Connecticut publishes final list": linked to CT and due 2026-12-15
    (approximate) on 2026-11-23 (project lead's choice; audit `watch.edit`, `watch:10`). The
    edit form has no State field, so the state was set through the app's own save endpoint.
- The workbook holds an external link to a staff member's local spreadsheet (left over from
  editing). It carries no data and the parser ignores it.

## New Hampshire (NH)

| Document | Pages | Notes |
| --- | --- | --- |
| [Full Medical Frailty Clinical Condition List](https://www.dhhs.nh.gov/sites/g/files/ehbemt476/files/media/media_document/community-engagement-full-clinical-condition-list.xlsx) (DHHS, "Medicaid Work/Community Engagement Requirements: Medical Frailty" page) | xlsx, 9 sheets | "Proposed Consolidated Medical Frailty Condition List". Last modified 2026-11-05. Public comment 2026-11-05 to 2026-12-07; hearings 2026-11-05 and 2026-11-10. Sent by the project lead on 2026-12-03 |
| [Consolidated Medical Frailty Condition List](https://www.dhhs.nh.gov/sites/g/files/ehbemt476/files/media/media_document/consolidated-medical-frailty-conditions.pdf) | PDF | Plain-language roll-up of the conditions; no codes. Same text as the workbook's first sheet |
| [Public Hearing Presentation (11/05/2026)](https://www.dhhs.nh.gov/sites/g/files/ehbemt476/files/media/media_document/medical-frailty-presentation-11052026.pdf) | PDF | Not yet read |

- **A proposal.** The project lead decided (2026-12-03) to publish it like Connecticut's
  draft: the source title says it is proposed, with comment until 2026-12-07, and a watch item
  looks for a final list.
- **Data-first screening.** NH screens members from claims, pharmacy, short-term disability
  and equipment data. The workbook is the claims logic: a code on a claim inside the lookback
  period (1 year; 5 years for substance use disorder) marks the member.
- **The site blocks scripted downloads** (HTTP 403 to `curl`); it was read in the project
  lead's browser.
- **Sheets** (header in row 1 unless noted; "Classification" column empty everywhere):

  | Sheet | Rows | Codes | Load? |
  | --- | --- | --- | --- |
  | Summary.Consolidated List | 159 | None (prose by federal category) | No |
  | Claims Exemption Categories | 9 | None: which code types count per category, and the lookback (title in row 1, header row 2) | No |
  | DX Codes | 10,993 | ICD-10-CM, dotted. Column D "Inpatient Hospital or Emergency Department Claim Required": Y on 29 codes | Yes |
  | DRG Codes | 824 | MS-DRG, 3 digits as text (`001`) | Yes (DRG added for NH) |
  | Drug Codes | 1,190 | NDC, 11 digits | Yes |
  | Proc Codes | 3,489 | 3,200 CPT, 37 CPT Category II/III, 252 HCPCS; short and long descriptions | Yes |
  | Proc Modifiers | 3 | `HW` state mental health agency funded, `HF` substance abuse program, `TM` individualized education program | No: a modifier is not a code by itself (project lead, 2026-12-03) |
  | Rev Code List | 47 | Revenue codes, 4 digits | Yes |
  | Thera Class | 52 | Specific therapeutic class codes (`C0D`, `H3W`), the same family as Louisiana's drug classes | Yes, as Drug class |

- **Categories** (column C, D or E by sheet): Serious or complex medical condition, Disabling
  mental disorder, Substance use disorder, Disability impairing an ADL, Blind or disabled SSA
  1614, and **Pregnancy or post-partum** (113 diagnosis, 30 DRG and 17 CPT rows). NH's summary says
  pregnancy and postpartum are a separate exclusion, not medical frailty. The project lead
  decided (2026-12-03) to load them anyway, mapped to the state-specific federal category.
- **Qualification:** the 29 diagnosis codes marked Y need an inpatient or emergency claim
  (`needs_support`, published); all other rows are enough by themselves.
- **CPT descriptions** are NH's own published text, so they can be shown with the citation.
- **Repeated rows:** the Drug Codes sheet lists 433 NDCs twice (same code, same category; 1,190
  rows, 757 codes), and Proc Codes repeats 7 HCPCS codes at the end (rows 3484–3490 repeat
  rows 11–80). Each code is stored once.
- **Loaded on production** by the project lead on 2026-12-03 (version 2), after `v0.13.1`.
  Checked through the browser the same day:
  - 16,155 entries: 10,993 ICD-10-CM, 3,237 CPT, 245 HCPCS, 757 NDC, 824 MS-DRG, 47 revenue,
    52 drug class. Every sheet row is present except the repeats above.
  - Federal mappings set by hand for all six categories (pregnancy → state-specific, 160
    entries); no suggestions pending. Comparison mappings not yet approved.
  - **Qualification reversed on DX Codes:** the 29 "Y" codes are stored as enough by itself and
    the 10,964 "N" codes as needing another code. The mapping screen labels each value
    correctly, so the per-value choice was swapped when mapping. Fix: a new draft with the DX
    profile corrected (N → Enough by itself, Y → Needs another code or documentation).
  - Source date shows 2026-12-03, the day it was loaded; the workbook prints no date.
  - `/codes/drg/001` lists New Hampshire; code search finds DRG `001`.
  - Watch item "New Hampshire publishes final list", linked to NH, due 2026-12-21.

## States added 2026-12-16

Sent by the project lead on 2026-12-16 and profiled the same day with the site's own reader.
Project lead decisions that day: the PDF reader is being fixed for the layouts that break it
(the AI cleanup path takes what is left); code systems SNOMED CT, ICD-10-PCS, place of service,
type of bill, LOINC and FDB MedID are being added; lookback periods and Utah's same-claim
pairing go in source notes only (no new fields).

## Maine (ME)

| Document | Pages | Notes |
| --- | --- | --- |
| [MaineCare Work Requirements Health Exemptions Code List](https://www.maine.gov/dhhs/sites/maine.gov.dhhs/files/inline-files/MaineCare-Work-Requirements-Health-Exemptions-Code-List.pdf) (DHHS) | 99 | Printed "Version: 1", **"Date: 12.08.26"** on every page. The workbook name in the PDF says 12.7.2026. Use 2026-12-08 |

- **The site blocks scripted downloads**; saved through a browser.
- Page 1: built "through internal clinical review and consultation with other state health
  departments and researchers at Harvard University" (the Harvard code list updated
  07/31/2026). "This list is subject to change."
- **Sections** (each a new page, header `Code | Code Type | Description | Category` on its first
  page only):

  | Section | Rows | Codes |
  | --- | --- | --- |
  | Exemption Categories (page 2) | 5 | None: code types per category and the qualifying window |
  | Diagnosis Codes | 3,209 | ICD-10-CM, dotted: 2,864 exact, 321 `*` wildcards (`A15.*`, `E08.1*`), 24 bare 3-character codes without `*` |
  | HCPCS Codes | 203 | HCPCS |
  | CPT Codes | 622 | CPT, 14 ranges (`32666-32671`); no Category II/III (the first profile counted 551) |
  | Drug Codes | 348 | NDC, 11 digits; all SUD medication |
  | Revenue Codes | 56 | Revenue, 4 digits |

  4,438 rows, no repeats. Maine marks whole categories with `*`, so a bare code without `*`
  reads as "this code only" (inferred by us).
- **Categories:** the five federal ones, one per row, mapping 1:1: Serious or Complex Medical
  Condition 2,208; Physical, Intellectual, or Developmental Disability 974; Substance Use
  Disorder 974; Disabling Mental Disorder 119; Blind or Disabled 92 (all glaucoma/vision; page 2
  calls it "Blind or Disabled SSA 1614"). No tiers.
- **Qualification: State doesn't say.** Page 1: "Each code has been assigned to one of the five
  health exemption category conditions". Page 2 lists which code types count per category.
- **Lookback** (page 2, "Window of Time That An Exemption Will Qualify"): 12 months; 60 months
  for SUD. Source notes only.
- **Pregnancy:** 43 pregnancy and delivery codes sit under Serious or Complex Medical Condition
  (`O09.*`, `O60.*`, `O80.*`, `O82.*`), and `O35.5XX0`–`O35.5XX9` under SUD. Maine names no
  pregnancy exemption; NH treats pregnancy as a separate exclusion. See `docs/legal-review.md`.
- No AMA notice; the CPT descriptions are Maine's own text.
- **Reader problems, fixed 2026-12-16:** centered Excel columns lost 691 diagnosis codes and
  shifted cells; page titles and footers read as rows; the CPT header merged with a note line.
  The reader now gets 4,439 rows with 5 unreadable: CPT cells holding lists of codes, for AI
  cleanup or hand edits. The PDF is a print of an .xlsx; the workbook would still be cleaner.
- **Loaded on production** 2026-12-19, version 1: 4,456 entries (3,209 ICD-10-CM, 640 CPT, 348 NDC, 203 HCPCS, 56 revenue) in the 5 federal categories. Page 77, line 17 loses the start of its first CPT range (Maine's own print); the rest of the cell is loaded and a watch item asks Maine.

## Massachusetts (MA)

| Document | Pages | Notes |
| --- | --- | --- |
| [MassHealth Medical Frailty Condition List](https://www.mass.gov/doc/masshealth-medical-frailty-condition-list/download) | 154 | Printed **"Preliminary (November 30, 2026)"** on every page. Workbook name in the PDF "…(2026-11-30)_2026-12-04 (02).xlsx"; created 2026-12-04 |

- **A preliminary list, open for comment** until 2027-01-15; feedback "will be considered for
  inclusion in early 2027". Like CT and NH, publishing it is the project lead's call, with a
  watch item.
- The list "applies only to the medical frailty exclusion"; pregnancy, postpartum and treatment
  programs "are determined using other data". MassHealth joins CMS's hold-harmless period
  (2027-01-01 to 2027-06-30).
- **Layout:** not a table. One caption ("Table 1. ICD-10-CM codes and corresponding
  descriptions"), then one line per code, `CODE - DESCRIPTION`, in a single text run
  (`A150 - TUBERCULOSIS OF LUNG`). Uppercase CMS-style short descriptions.
- **Codes:** 6,571 ICD-10-CM, **undotted**, no repeats, no ranges or wildcards; 48 bare
  3-character codes. 1,519 letter + 4 digit codes also fit the HCPCS shape; the caption says all
  are ICD-10-CM.
- **No categories or tiers.** Page 1 names the federal groups but assigns none to codes.
- **Qualification: State doesn't say.** Page 1: the list "will be used to identify the presence
  of conditions that can qualify an individual", through "an administratively streamlined,
  data-driven process … using claims, encounter, and eligibility data". No lookback stated.
- Overlap: 5,058 codes are also on Michigan's list.
- **Reader:** stopped with "no table header with a code column" until 2026-12-16; it now reads
  the `CODE - DESCRIPTION` lines as a two-column table, 6,571 codes, none unreadable.
- **Loaded on production** 2026-12-19, version 1 (the preliminary list; published by the project lead's decision, 2026-12-19): 6,571 entries, "state doesn't say". Watch item: comment period ends 2027-01-15.

## Michigan (MI)

| Document | Pages | Notes |
| --- | --- | --- |
| [Medically Frail Exemption - Diagnosis Code List](https://www.michigan.gov/healthymiplan/-/media/Project/Websites/mdhhs/Assistance-Programs/Medicaid-BPHASA/Medicaid-Changes/HMP-MF-Codes-List.pdf) (MDHHS, Healthy Michigan Plan Work Requirements) | 142 | Footer **"Rev. 12/8/26 … SUBJECT TO CHANGE"**; "Effective January 2027". No date in the file name. Landing page https://www.michigan.gov/healthymiplan/medical-frailty |

- **The site blocks scripted downloads**; saved through a browser.
- **Tables:** Diagnosis codes, pages 1–136, `Diagnosis Code | Short Description`, 5,372 rows;
  Procedure codes, pages 137–142, `Code | Short Description`, 240 rows. No repeats.
- **Codes:** 5,372 ICD-10-CM, dotted, exact (46 bare 3-character codes); 232 HCPCS (equipment,
  prosthetics, `T1000`, `J0571`–`J0573`); **8 CPT** (`77300`, `77334`, `77427`, `96413`, `96415`,
  `96416`, `99291`, `99292`).
- **AMA notice on every page:** "CPT codes, descriptions and two-digit modifiers only are
  copyright American Medical Association." The 8 CPT descriptions are AMA short descriptors
  ("Chemo iv infusion 1 hr"). See `docs/legal-review.md`.
- **No categories or tiers.** 7 descriptions (`E08.3211`, `E08.3311`, ...) carry stray text
  "Higher-acuity diabetes with complications and related condition", in the PDF itself; the
  workbook may have an unprinted category column (a guess).
- **Qualification: State doesn't say.** The list gives "diagnosis codes used to identify
  conditions considered medically frail. Refer to the Michigan Medicaid Provider Manual, MMP
  Bulletins and other relevant information on how these codes are used". Not yet read.
- **Reader:** reads every code correctly. The page footer read as a row (142 rows, 2.5%, above
  the 2% publish block) until 2026-12-16; it is now dropped: 5,612 codes, none unreadable.
- **Loaded on production** 2026-12-19, version 1: 5,612 entries (5,372 ICD-10-CM, 232 HCPCS, 8 CPT), all "state doesn't say".

## Minnesota (MN)

| Document | Pages | Notes |
| --- | --- | --- |
| [Overarching Medical Frailty Code List](https://mn.gov/dhs/assets/mndhs_public-overarching-medical-frailty-code-list_11-23-2026_tcm1053-775913.xlsx) (DHS) | xlsx, 25 sheets | Printed **"Last updated: 11/23/2026"**; file name 11-23-2026. The project lead's "11/30" is not in the file. SHA-256 `ed5e0006…54a7ca9e` |

- Background sheet: MN is a plaintiff against the CMS rule; tiers follow the CMS guidance of
  2026-09-03, built from the Harvard memo and the CCW algorithms. Pregnancy and postpartum are
  "a separate … exception and are therefore not currently included".
- **Sheets to load** (header under a title row; the rest are prose, the overarching copies
  without a category, and 11 Tier 2 SCMC organ-system subsets that MN calls not all inclusive):

  | Sheet | Rows |
  | --- | --- |
  | MN_Tier 1 SUD / DMD / ADL impair / SCMC | 59 / 27 / 121 / 480 (+16 section headings) |
  | MN_Tier 2 SUD / DMD / ADL impair / SCMC ICD-10 Master | 448 / 186 / 1,183 / 4,497 |
  | MN_Tier 2 Overarch Utilization | 1,189 |

- **Codes:** ICD-10-CM, mostly undotted, some dotted; bare 3-character codes and a few `x`
  wildcards. CPT (Tier 1 55, 28 of them ranges; Utilization 340, 76 ranges). HCPCS (Tier 1 31;
  Utilization 271, ranges `J9000–J9999`). **ICD-10-PCS** (Tier 1 8, 5 of them truncated prefixes
  such as `0BY`; Utilization 55). NDC 348. Revenue 52 (3-digit categories like `065`, ranges,
  trailing dashes). MS-DRG 11 (ranges with text). **Place of service** 24. ICD-10-PCS and place of
  service are being added as code systems.
- **Categories:** one sheet per federal category and tier: SUD, DMD, ADL impair, SCMC. No blind
  or disabled sheet (SSA disability is checked separately). Some codes sit on two category
  sheets (Tier 1: 10; Tier 2: 81).
- **Qualification** (MN Methodology sheet):
  - Tier 1, enough by itself: "a claim with a Tier 1 ICD-10 code in the primary or secondary
    position in the last 12 months will be determined medically frail". The sentence names
    only ICD-10 codes; for the other Tier 1 code systems it is inferred by us.
  - Tier 2 diagnoses, need another code: "at least one inpatient claim with a Tier 2 ICD-10 code
    … OR at least two outpatient claims … OR a qualifying Tier 2 'Utilization' code … on the same
    claim as a Tier 2 ICD-10 code", within 12 months.
  - Tier 2 utilization codes, supporting only: they count "on the same claim as a Tier 2 ICD-10
    code".
  - "It is not a one-to-one diagnosis list." Tier 3 is self-attestation for 2027, no codes.
  - The 12-month lookback and claim counts go in the source notes only.
- **337 codes are on both Tier 1 and Tier 2**: shown as enough by itself (project lead,
  2026-12-16).
- **Repeats:** 109 on SCMC Master, 113 on Tier 2 Overarching (same code and category).
- **Reader:** reads every sheet completely. Problems are in MN's cells: about 320 rows hold the
  code and description in one cell (`T40.0X1A        Poisoning by opium…`, `G00.x – Bacterial
  meningitis`); a few code-type labels are wrong (PCS labelled CPT, `450` labelled revenue).
- **Loaded on production** 2026-12-19, version 1: 7,806 entries from 9 sheets (388 duplicate rows merged). Tier 1 codes that are not ICD-10-CM are marked inferred. The draft check said "The file names AK", a false match on Minnesota's own file; confirmed by typing MN.

## Nevada (NV)

| Document | Pages | Notes |
| --- | --- | --- |
| [Nevada medical frailty code set (draft)](https://www.nevadamedicaid.nv.gov/contentassets/0d240b544690472992eaf21404abb6db/nevada_medical_frailty_code_set_draft_10_8_26.pdf) | 75 | **No title, state name or date printed.** "DRAFT 10/8/26" is from the file name only; PDF created 2026-10-08. The project lead expects an update |

- **One table**, header on page 1 only: `Description | Code | Code Designation | Medical
  Frailty Category | Code System / Code Type`. About 4,300 rows, 4,101 distinct codes; no
  legend, notes or CPT notice.
- **Codes** (by shape; the state's code-system column is wrong on about 520 rows, e.g. 504
  ICD-10-CM codes labelled "HCPCS Level II"): ICD-10-CM ~2,410, dotted and undotted mixed (69
  wildcards, ranges `F41.*-F42.*`, `D80-D83`, `M30-M31.*`, 336 bare 3-character codes); CPT ~746
  (Nevada's own text, 135 say "verify exact descriptor"); HCPCS ~539; NDC 347 (62 lost their
  leading zeros); FDB HIC3 drug class 103; **FDB MedID** 19 (being added as a code system);
  revenue ~105 (leading zero dropped); MS-DRG ~30.
- **Categories** (the five federal ones, with spelling variants to merge): Serious or Complex
  Medical Condition 2,150; Physical Intellectual (or) Developmental Disability 1,162; Substance
  Use Disorder 605; Disabling (Diabling) Mental Disorder 218; Blind or Disabled 87; and **"Serious
  or Complex Medical Condition\*"** 78, all pregnancy codes, the asterisk not explained. No tiers.
  **Decision (project lead, 2026-12-16):** the 78 asterisked pregnancy codes are kept under
  Serious or Complex Medical Condition, as Nevada filed them (their own category, named as
  Nevada wrote it, mapped to that federal category). Legal review item 15 covers pregnancy
  codes.
- **Qualification: Nevada doesn't say.** "Code Designation" is 0 (2,069), 1 (1,139) or 2
  (1,092) and is not defined. It is Louisiana's template; the pattern fits Louisiana's likely
  meaning (every NDC is 2, diagnoses are 0 or 1). **Decision (project lead, 2026-12-16):** read
  it Louisiana's way, `0` enough by itself, `1` needs another code or documentation, `2`
  supporting only, marked **"Inferred by us"** (qualification basis inferred).
- **Repeats:** 83 exact repeats; 100 codes appear with **different designations** (`D70`,
  `E11311`: 0 on page 28, 1 on pages 41–42).
- Not in ICD-10-CM FY2027: the WHO-style codes Louisiana also has (`F30.0`, `S06.7`, `R57.2` ...).
- **Load helpers (2026-12-16):** a dotted code in a "HCPCS Level II" or "CPT" row now reads as
  ICD-10-CM (214 rows; `E10.10` had read as the HCPCS code E1010). The 63 short NDCs (one
  labelled "Other Clinical/Administrative Code") are padded with **Pad NDCs to 11 digits**. 10
  undotted ICD-10-CM codes labelled HCPCS (`E0900`, `G9050`, `L4050` …) are valid HCPCS codes
  too and still need a hand fix (`docs/load-batch-2026-12.md`, Nevada).
- **Reader problems, fixed 2026-12-16:** the PDF prints "Code DesignationMedical Frailty
  Category" as one run, which merged the category into the code-system cell; 348 rows on pages
  3, 12, 16, 17, 41 and 46 shifted one column left. Now 4,301 rows, 71 unreadable: short NDCs
  (lost leading zeros) and DRGs, problems in the codes themselves. No title text, so the
  state-name check has nothing to match.
- **Loaded on production** 2026-12-19, version 1 (Nevada's draft of 10/8/26; published by the project lead's decision, 2026-12-19): 4,123 entries in 6 categories, designation 0/1/2 read Louisiana's way and marked inferred. Watch item: Nevada's final code set.

## North Carolina (NC)

| Document | Pages | Notes |
| --- | --- | --- |
| [NC Medicaid Medically Frail Code List](https://medicaid.ncdhhs.gov/media/16377/download?attachment) (DHHS) | xlsx, 2 sheets | Printed **"Code List Effective: January 1, 2027"**; file name "…Code List 01012027.xlsx"; posted 2026-12-04. Byte-identical to the Google Sheets copy (SHA-256 `79e24045…de334aa6`); cite the DHHS URL |
| [NC Medicaid Work Requirements- Medical Frailty](https://medicaid.ncdhhs.gov/hr-1-work-requirements-medical-frailty) (Policy No HR-1) | 5 | Posted 2026-12-04, effective 2027-01-01. Links the list and the DSS-8209 provider form |

- The workbook mentions an "Appendix B" (Tailored Plan diagnoses) that it does not contain.
- **Sheets** (8 title rows, header in row 14: `Code Type | Code | Description | Medically Frail
  Category | Effective Date | End Date`):

  | Sheet | Rows | Codes |
  | --- | --- | --- |
  | Tier 1 Code List | 24,377 | **SNOMED CT 11,169**, ICD-10-CM 11,020, CPT 1,092 (28 with a modifier, `90785-HG`), HCPCS 745, **ICD-10-PCS 172**, revenue 94, **LOINC 44**, MS-DRG 37, SCOS 4 (NC service categories) |
  | Tier 2 Code List | 239 | ICD-10-CM 187, HCPCS 51, CPT 1 |

  SNOMED CT, ICD-10-PCS and LOINC are being added as code systems. Without SNOMED, LOINC and
  SCOS the two tiers hold 13,399 rows. No repeats within a sheet; 9 codes are on both tiers.
- **Categories:** the four federal ones in the law's words (no blind or disabled); 228 rows name
  two or three, joined with " / " ("Physical/IDD"). Policy §3.0: "Conditions may be listed in
  more than one category." The review's **Use the category as the state's federal category**
  copies the category into the state's federal category cell, which splits on " / " (since
  2026-12-16), so each row keeps every federal category NC named.
- **Qualification:**
  - Tier 1, enough by itself: "Tier 1 diagnoses and services qualify an individual as
    Medically Frail"; "Provider documentation is not required … if NC Medicaid is able to
    confirm through available data, claims, or electronic health records" (§3.1).
  - Tier 2, needs another code or documentation: "additional information or evaluation of other
    factors is needed"; "Provider documentation is required" (§3.2). "This Tier 2 list is not
    fully finalized and will be built out further and automated later in 2027."
  - Tier 3 is provider documentation for unlisted conditions. No lookback stated.
- **"Significant impairment" language: not confirmed removed.** The project lead said NC updated
  to eliminate it. The ADL category still reads "…disability that **significantly impairs**
  their ability to perform 1 or more activities of daily living", in the workbook and in policy
  §1.1(d) and §3.0. This is the only version found (posted 2026-12-04).
- **Reader:** correct on both sheets. Problems are in the data: SNOMED, LOINC and SCOS were
  unknown code types (one 11-digit SNOMED code read as an NDC); CPT with a modifier; 2 truncated
  PCS prefixes (`0FY0`, `0FYG`); `G0378`, `T1019`, `T1021` labelled CPT.
- **Not loaded: 28 CPT codes with a modifier** (project lead, 2026-12-16), all on Tier 1 (rows
  12582–12623). The site stores no modifier, and the base code alone would count every claim
  with it, which NC does not do. Source note: "North Carolina also lists these CPT codes with
  a modifier (HF, HG or HH; substance use programs); they are not shown here: 90785-HG,
  90791-HG, 90792-HG, 90832-HG, 90834-HG, 90839-HG, 90846-HG, 90847-HG, 90853-HG, 96164-HG,
  96165-HG, 99213-HG, 99214-HG, 99221-HF, 99221-HG, 99221-HH, 99222-HF, 99222-HG, 99222-HH,
  99232-HF, 99232-HG, 99232-HH, 99233-HF, 99233-HG, 99233-HH, 99238-HF, 99238-HG, 99238-HH."
- **Loaded on production** 2026-12-19, version 1: 24,578 entries (11,207 ICD-10-CM, 11,169 SNOMED CT, 1,062 CPT, 798 HCPCS, 172 ICD-10-PCS, 94 revenue, 44 LOINC, 37 MS-DRG, 4 other); Tier 1 enough by itself, Tier 2 needs another code. Not loaded: the 28 modifier codes and `G000`. `0FY0` and `0FYG` loaded as the transplant ranges `0FY00Z0-0FY00Z2` and `0FYG0Z0-0FYG0Z2`.

## Ohio (OH)

| Document | Pages | Notes |
| --- | --- | --- |
| [Medically Frail ICD-10 Codes](https://dam.assets.ohio.gov/image/upload/medicaid.ohio.gov/Providers/group-viii/Copy_of_Medically_Frail_ICD-10_Codes_-_10.29.2025.pdf) (ODM) | 53 | **No title or date printed.** File name dated 10.29.2025, but the PDF was created 2026-09-21; the year is doubtful. SHA-256 `544ef1ae…b44bb477` |

- **One table**, header on page 1 only: `ICD-10 | ICD-10 Description | Category | Category
  Description | Lookback Period`. 1,935 rows, sorted by code.
- **Codes:** ICD-10-CM only, **undotted** except 26 dotted rows. 1,864 distinct; 30 bare
  3-character codes; no wildcards or ranges. Every code is in FY2027 (37 headers). 23
  letter + 4 digit codes are also real HCPCS codes; the header says ICD-10.
- **Categories:** the statute clause letter, with a name: `bb` SUD 338, `cc` Disabling Mental
  Disorder 112, `dd` Developmental Disability 79, `ee` Serious or Complex Medical Condition
  1,406. Each maps 1:1 to a federal category. No `aa` (blind or disabled). No tiers.
- **Qualification: State doesn't say.** The file gives only a lookback per row: "1-year
  lookback" (`cc`, `dd`, `ee`) or "5-year lookback" (`bb`). Source notes only. An ODM webinar
  Q&A mentions "qualifying ICD-10 diagnoses from claims data" (not read in full).
- **Repeats:** 33 codes, 71 extra rows: 26 in both `dd` and `ee` (chromosomal), 6 in `cc` and
  `dd` (autism), and 39 pairs with the same code and category but two descriptions (CMS
  uppercase short form and mixed-case long form; two lists merged, it seems).
- 299 descriptions print "." where the workbook had a line break; shown as published.
- **Reader:** correct (1,935 of 1,935 in order).
- **Loaded on production** 2026-12-19, version 1: 1,896 ICD-10-CM entries in 4 categories (39 duplicate rows merged); Ohio's `bb`..`ee` column is the state's federal category.

## Utah (UT)

| Document | Pages | Notes |
| --- | --- | --- |
| [Medically Frail Codeset](https://obbba-support.medicaid.utah.gov/wp-content/uploads/2026/10/DiagnosesforMedicallyFrail_10.2026-1.pdf) (Utah Medicaid) | 514 | Printed **"October 8, 2026"**; file name "Diagnoses for Medically Frail 10.2026". Made from Google Sheets on 2026-10-13. Use 2026-10-08 |

- Page 1 is a glossary of tiers and "Qualifying Service Code Types (for Tier 2
  Combinations)". Then 47 sections, each with a heading and its own header; no CPT notice.
- **Sections:**

  | Part | Pages | Rows | Codes |
  | --- | --- | --- | --- |
  | Tier 1 diagnoses, 19 sections ("Cancer Tier 1 Diagnoses (ICD-10-CM)") | 2–465 | 5,175 | ICD-10-CM |
  | Tier 2 diagnoses, 24 sections, each naming its paired service group | 2–465 | 15,174 | ICD-10-CM |
  | Qualifying service codes: ADL, DMD, SCMC, SUD, Other Specialized Services | 466–514 | 1,860 | "HCPCS" 1,706 (1,410 are CPT), RevenueCd 68, **ICD-10-PCS** 55, **POS** 15, **TOB** 16 |

  ICD-10-PCS, place of service and type of bill are being added as code systems.
- **Codes:** 20,349 diagnoses, all ICD-10-CM, **undotted**; 59 bare 3-character codes; no
  wildcards or ranges. 53 are not in FY2027 (the retired `S06` loss-of-consciousness set, as in
  Connecticut, and `T404X1A`). 2,011 have the HCPCS shape. Uppercase CMS-style short
  descriptions. CPT descriptions are Utah's own text.
- **Categories** are the section names (Amputations and Fractures 3,044 Tier 1 and 9,845 Tier 2;
  Cancer; Blind and Disabled (BD); Disabling Mental Disorder ...). Headings name ADL, BD, DMD and
  SUD; the pairing lines name SCMC. Mapping the organ-system sections to federal categories is
  our guess. "Cardiology 2" (sic) is Cardiology.
- **Qualification** (page 1, the state says so):
  - Tier 1, enough by itself: "Standalone ICD-10-CM diagnosis codes that independently indicate
    substantial impairment in completing qualifying activities and classify an individual as
    medically frail".
  - Tier 2, needs another code: "Diagnosis codes that require combination with a secondary
    qualifying service code to establish medical frailty". Each section names its group, e.g.
    "In combination with Serious or Complex Medical Condition (SCMC) Services".
  - Service codes, supporting only (our wording): "Qualifying Service Code Types (for Tier 2
    Combinations)".
  - **Same-claim pairing:** four Tier 2 sections (Other ADL, Other DMD, Glaucoma, Other SCMC)
    say "On same claim as Other Specialized Services". Source notes only. No lookback stated.
- **Repeats:** 12 diagnosis codes in two sections (`Z4901`, `K7011`–`K7041`, `G8254` ...); 56
  service codes across service groups.
- **Reader problems, fixed 2026-12-16:** the 43 diagnosis sections merged into one table and
  centered two-line descriptions were misread. The reader now adds Section, Section note and
  Tier columns from each heading, reads all 401 centered descriptions right, and recovers
  `HZ48ZZZ`, `HZ49ZZZ`, `HZ4BZZZ` and `T1012`: 22,216 rows, 77 unreadable before the new code
  systems (7 glossary rows, 15 POS, 55 ICD-10-PCS).
- **Loaded on production** 2026-12-19, version 1: 22,196 entries (20,349 diagnosis rows; 1,860 service codes as supporting only: CPT, HCPCS, ICD-10-PCS, place of service, type of bill, revenue). The 134 "Cardiology 2" rows were set to Tier 2, needs another code.

## Washington (WA)

| Document | Pages | Notes |
| --- | --- | --- |
| [Medically frail code list](https://www.hca.wa.gov/assets/billers-and-providers/medically-frail-code-list.xlsx) (HCA, linked from the [Apple Health work requirements page](https://www.hca.wa.gov/free-or-low-cost-health-care/i-need-medical-dental-or-vision-care/apple-health-medicaid-work-requirements)) | xlsx, 2 sheets | Printed **"Last Updated: 12/14/2026"** (not 12/06); no date in the file name. SHA-256 `35ba4231…a10d3d2e` |

- Cover Page title: "Health care procedure, diagnosis, and prescription drug codes supporting
  medical frailty exemptions from community engagement requirements". It lists a "Background"
  sheet that the workbook does not contain.
- **Sheet "Medical Frailty ICD-10 codes"**, 6,179 rows: `Diagnosis Code | Description |
  Diagnosis Cluster | Type of Code | Statutory Category | Source (CCW, ABP) | Existing CCW
  Diagnosis Cluster … or Newly Defined Cluster (CCW, New)`.
- **Codes:** ICD-10-CM 5,807, dotted (46 bare 3-character codes; 72 not in FY2027, mostly the
  retired set Connecticut has); NDC 348; HCPCS 24 (3 terminated). NDC and HCPCS are typed
  `HCPCS/NDC`; all are opioid treatment.
- **Categories:** "Statutory Category" is WA's federal category per code: SCMC 3,303, PD-ID-DD
  1,179, SUD 1,163, DMD 410, blind or disabled 124. "Diagnosis Cluster" is WA's own grouping, 71
  CCW-style names. No tiers.
- **Qualification:** enough by itself, the state says so: "Codes that were identified as
  suitable for automatic medical frailty exemption." The HCA page adds service and setting
  exemptions (nursing home, MAC, MPC, CFC, PACE, private duty nursing, PASRR, four residential
  schools) and self-attestation through 2027. No lookback stated.
- **Repeats:** 5,761 distinct codes; 304 codes sit in several clusters (418 extra rows); 4
  (`Z74.01`–`Z74.3`) under two statutory categories; 7 exact repeats.
- **Reader:** correct (6,179 rows, none unreadable).
- **Loaded on production** 2026-12-19, version 1: 6,172 entries (5,800 ICD-10-CM, 348 NDC, 24 HCPCS), all enough by itself, 71 categories.

## Codes the seed lists contain that ICD-10-CM FY2027 does not

Found by the CCSR coverage check (M5 step 2, 2026-11-02; `pnpm --filter @mfcd/reference-data
ccsr-coverage` against local D1 with GA, LA, MT and NE published). 16 codes in the GA, LA and NE
lists are not ICD-10-CM codes in FY2027 (normalized, no dots): `A16`, `C97`, `F300`, `G41`,
`M800XS`, `O757`, `S067`, `S221`, `S228`, `S337`, `S428`, `S528`, `S628`, `S932`, `T6522A`,
`X2042`. Why each is wrong (a deleted code, a typo, a truncation) is not yet checked. Four more matched only by prefix: `C64.12`,
`H42.19`, `M23.1`, `R57.2`. Not yet traced to a state and page; do that before contacting a state.

## Federal and court rulings

- ***Massachusetts v. Oz*, D. Mass. No. 1:26-cv-12962-RGS, Dkt. 147, 2026-10-29** (Judge
  Stearns, summary judgment). Opinion:
  https://hpmmatters.publichealth.gwu.edu/sites/g/files/zaxdzs6671/files/2026-10/MSJ%20Decision%20(Mass%20v.%20Oz)%20(1).pdf
  - Vacated the IFR's extra requirement (42 CFR 435.554(c)(5)(i)) that a condition must
    "significantly impair[] the individual's ability to comply with the community engagement
    requirement", on top of the five statutory categories. Permanent injunction; a 6-month
    enforcement stay for the 26 plaintiffs (25 states + DC). LA, MT, GA and NE are not plaintiffs.
  - **The opinion never mentions tiers** (checked: zero hits for "tier"). It does not strike
    down any state's code list, tiers or combination rules. Its effect on tiers is indirect:
    CMS's tier model existed to show the now-vacated "ability to comply" element, so states
    may loosen combination rules, but none of the four seed states had changed theirs by
    2026-11-01.
  - Secondary sources say the vacatur applies nationwide (not confirmed from the opinion).
    No appeal found as of 2026-11-01; the appeal window runs to about 2026-12-28. Re-check then.
  - Related: *Taylor v. Kennedy*, D. Md. No. 1:26-cv-03705 (filed 2026-09-18), pending.
- **CMS IFR**, 91 FR 33348 (2026-06-03): states must keep an auditable condition list,
  revise it regularly, and track changes.
  https://www.federalregister.gov/documents/2026/06/03/2026-11094/medicaid-program-community-engagement-requirement-for-certain-individuals
- **CMS "Implementing Medical Frailty" deck** (released 2026-09-08): an optional three-tier
  model (1 = a code alone qualifies; 2 = a diagnosis plus utilization/pharmacy/DME/other data;
  3 = manual review). It encourages states to label tiers on their lists. Z codes alone
  should not qualify.
  https://www.medicaid.gov/resources-for-states/working-families-tax-cut-legislation/community-engagement/ImplementingMedicalFrailtyDeck.pdf
- **Current rule per seed state (2026-11-01):**
  - MT: a claim with a code from **either tier** qualifies (no combination), at least one claim
    in 12 months (https://prod-dphhs.mt.gov/medicaidchanges/MedicallyFrail). The December 2026
    list has no tiers.
  - GA: Attachment A conditions "satisfy the criteria"; Attachment B conditions "may meet the
    criteria ... if combined with certain diagnoses or documentation", and DCH "will develop a
    policy and process" for B (https://pathways.georgia.gov/hr-1-changes-pathways, verified).
  - LA: three kinds of code (see Louisiana above).
  - NE: the index "is not a one-to-one diagnosis list"; members "might have to meet other
    criteria" (process PDF).
- **H.R.1, Public Law 119-21, §71119** (enrolled text:
  https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm): adds the
  community engagement requirement as Social Security Act §1902(xx). The medically frail
  exclusion is §1902(xx)(9)(A)(ii)(V), "medically frail or otherwise has special medical needs
  (as defined by the Secretary)", including clauses (aa)–(ee); verbatim in
  `packages/shared/src/categories.ts` (checked 2026-11-01). "As defined by the Secretary" is
  what the CMS IFR filled in, and the part *Massachusetts v. Oz* vacated.
- CMS ICD-10-CM code files (public domain): https://www.cms.gov/medicare/coding-billing/icd-10-codes
- CMS HCPCS Level II quarterly files (public domain): https://www.cms.gov/medicare/coding-billing/healthcare-common-procedure-system/quarterly-update
