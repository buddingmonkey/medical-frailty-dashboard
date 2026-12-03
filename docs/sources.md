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
- Open: the HIV diagnoses the Board added in 2026-08 (below) postdate these July files, and the
  posted A and B are still the July files. Watch the notices page for a revised list.
- Columns: `Code | Code Type | Description | Yes/ No | Rationale`. Every row reviewed so far is
  "Yes". Keep `yes_no` and `rationale` in `attributes_json`. If a later file has "No" rows,
  they are **not** frail codes. Do not publish them as included (add an ingestion check).
- Codes are dotted (`F10.26`) and sometimes parent categories (`F01`, `F10`). Letters can
  sit anywhere after the first digit (`C7A.010`, `C96.Z`, `F03.A2`, `M35.0B`), and 7th-character
  placeholders (`S06.2X0A`, `T84.50XA`) are exact codes. No wildcards or ranges in
  Attachment A (profiled 2026-11-01, 1,684 codes).
- **Against ICD-10-CM FY2027** (2026-11-01): A has 1 code CMS does not list (`G41`), B has 3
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

- Columns: `Category (tier) | Category | Condition Name | Code | Code Name`.
- Tiers: "Tier 1 - DPHHS Approved Condition", "Tier 2 - Frailty Indicators".
- Categories: SCMC (serious/complex medical condition), SUD, DMD (disabling mental disorder),
  SID-SDD-SPD (intellectual/developmental/physical disability), B (likely blind), and Tier 2
  "Impact on Ability to Work".
- Wildcards: `C34.x`, `K70.X`, `D57.0X`, `Q90.x`, `Z89.x`.
- Truncated ranges: `L89.500-L89` (the PDF cuts the column). Flag for manual entry. The review
  (2026-11-02) shows 3 rows that cannot be read and 37 bare categories to decide; every exact
  code is in the CMS lists.
- The same code can appear under several condition names (`Z74.09` three times). These are
  separate entries, not duplicates.
- **PDF layout** (2026-11-02): title lines and a "Medically Frail IFC" line above the header,
  header only on page 1, and mixed alignment: on pages 3–4 the code is on the top line of its
  row and the tier/category on the bottom line; on page 2 the code is on the bottom line with
  the name wrapped above. 314 rows.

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
    in 12 months (https://prod-dphhs.mt.gov/medicaidchanges/MedicallyFrail).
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
