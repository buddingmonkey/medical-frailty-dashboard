# Loading the December 2026 batch: the hand fixes, state by state

For the admin who loads the 11 lists profiled on 2026-12-16, after `v0.15.0` is live. Read
`docs/add-state-source.md` first: this guide does not repeat its steps. It says what to type and
choose for each state, and gives every fix that needs your hands.

**Where the numbers come from.** Each file was run through the site's own reader and review
code on 2026-12-16, with the CMS code lists loaded: first the code in `v0.15.0`, then again
with the load helpers (pad NDCs, dotted codes never HCPCS, " / " between federal categories,
bulk tier change, more code-and-description splits) for Utah, North Carolina, Minnesota and
Nevada. Those four sections assume the helpers are live. Your screen should show the same
counts. If a count is very different, stop and ask before you send anything.

The files are in the project lead's folder `frailty-sources/2026-12-16/`. The states are in
order, easiest first.

## Rules for every state

- **Store the file first** (Admin → Source files) with the title, URL and date given below.
  When a document prints no date, leave the date empty.
- **Whole category or this code only?** For every state in this batch, choose **Whole category
  for all shown**. Most of these bare 3-character codes (`F71`, `G35`) have no codes under them,
  so both answers mean the same thing. The rest (`S15`, `F42`, `G20`) are headings or codes
  that CMS has since split. For those, "This code only" would match no claim, so "whole
  category" is the only reading that makes sense.
- **"Not in the CMS lists"** rows are the state's own codes (retired codes, WHO-style codes,
  HCPCS codes CMS no longer lists). Keep them as published unless this guide says otherwise.
- **"Duplicate of an earlier row"** needs nothing: duplicates are merged when you publish.
- **A table this guide says to skip:** choose the next table and do not send the skipped one.
- **"Drop and note":** drop the row, then add a line to the state's watch item (see "Watch
  items" at the end), so the lead can record it in `docs/sources.md` and ask the state.
- **Lookback periods** and Utah's same-claim pairing are already recorded in
  `docs/sources.md`. You do not need to enter them.
- After each publish, do the mappings and federal categories (steps 7 and 8 of
  `docs/add-state-source.md`). Each state's section ends with what to expect there.

## 1. Washington (WA): new

- **File:** `WA.xlsx`. **Title:** Medically frail code list. **URL:**
  `https://www.hca.wa.gov/assets/billers-and-providers/medically-frail-code-list.xlsx`.
  **Date:** 2026-12-14 (printed "Last Updated: 12/14/2026").
- **Tables:** skip **Cover Page** (no rows). Load **Medical Frailty ICD-10 codes** (6,179 rows).
- **Columns:**

  | Column | Means | Change from the guess? |
  | --- | --- | --- |
  | Diagnosis Code | Code | |
  | Description | Description | |
  | Diagnosis Cluster | **Category** (WA's own grouping, 71 names) | Yes |
  | Type of Code | Code system | |
  | Statutory Category | **Federal category (the state's own)** | Yes |
  | Source (CCW, ABP) | Ignore | |
  | Existing CCW Diagnosis Cluster … | Ignore | |

- **Qualification:** Same for every row → **Enough by itself**, **Stated by the state** ("Codes
  that were identified as suitable for automatic medical frailty exemption").
- **Category / Tier for every row:** leave both empty.
- **Review:** 6,179 rows: 6,133 ready, 46 need a decision, 0 cannot be read.
  - Show **Needs a decision** (46) → **Whole category for all shown**.
  - 372 rows say "Code system text not recognized; guessed from the code": WA writes
    `HCPCS/NDC`. The guess reads 348 NDCs and 24 HCPCS codes correctly. Nothing to do.
  - 72 rows are not in the CMS lists (mostly retired codes). Keep them.
- **After publishing:** every row carries WA's own federal category, so step 8 has little to
  confirm. Step 7 has 71 clusters to map; the CCSR suggestions should cover most of them.

## 2. Michigan (MI): new

- **File:** `MI.pdf`. **Title:** Medically Frail Exemption - Diagnosis Code List. **URL:**
  `https://www.michigan.gov/healthymiplan/-/media/Project/Websites/mdhhs/Assistance-Programs/Medicaid-BPHASA/Medicaid-Changes/HMP-MF-Codes-List.pdf`.
  **Date:** 2026-12-08 (footer "Rev. 12/8/26").
- **Tables:** two, send both to the same draft. **Pages 1–136** (5,386 rows: 5,372 diagnoses
  and the first 14 procedure codes, all read correctly) and **Pages 137–142** (226 rows).
- **Columns:** Diagnosis Code / Code → Code; Short Description → Description.
- **Qualification:** Same for every row → **State doesn't say**.
- **Category / Tier:** leave empty.
- **Review:** Pages 1–136: 46 need a decision (bare codes) → **Whole category for all shown**.
  29 are not in the CMS lists; keep them. Pages 137–142: all 226 ready.
- **Legal review item 14:** the 8 CPT descriptions are AMA text reprinted by Michigan. Load
  them as published unless the legal team has said otherwise by then.
- **After publishing:** no categories. In step 7 map "(no category)" by code (relation "by
  code"); in step 8 use chapter overrides, as for Georgia and Nebraska.

## 3. Ohio (OH): new

- **File:** `OH.pdf`. **Title:** Medically Frail ICD-10 Codes. **URL:**
  `https://dam.assets.ohio.gov/image/upload/medicaid.ohio.gov/Providers/group-viii/Copy_of_Medically_Frail_ICD-10_Codes_-_10.29.2025.pdf`.
  **Date:** leave empty (none printed; the file name says 10.29.2025 but the PDF was made in
  2026).
- **Table:** one, **Pages 1–53**, 1,935 rows.
- **Columns:**

  | Column | Means | Change from the guess? |
  | --- | --- | --- |
  | ICD-10 | Code | |
  | ICD-10 Description | Description | |
  | Category (`bb`, `cc`, `dd`, `ee`) | **Federal category (the state's own)** | Yes |
  | Category Description | **Category** | Yes |
  | Lookback Period | Ignore | |

- **Qualification:** Same for every row → **State doesn't say**.
- **Review:** "ICD-10-CM codes have no dots" is ticked by itself; leave it. 54 need a decision:
  1. Show **Needs a decision** (54) → Code system for the 54 rows shown → **ICD-10-CM** → **Set
     code system**. These 23 codes are also real HCPCS codes; the column header says ICD-10.
  2. Still on Needs a decision (31) → **Whole category for all shown**.
  - 39 duplicates (the same code twice with two descriptions) merge on publish.
- **After publishing:** every row carries Ohio's clause letter, so step 8 has little to confirm.
  Step 7 has 4 categories.

## 4. Massachusetts (MA): new, preliminary

- **Publish only if the project lead agrees:** this is a preliminary list, open for comment
  until 2027-01-15.
- **File:** `MA.pdf`. **Title:** MassHealth Medical Frailty Condition List (preliminary).
  **URL:** `https://www.mass.gov/doc/masshealth-medical-frailty-condition-list/download`.
  **Date:** 2026-11-30 (printed "Preliminary (November 30, 2026)").
- **Table:** one, **Pages 2–154**, 6,571 rows. Code → Code, Description → Description.
- **Qualification:** Same for every row → **State doesn't say**.
- **Category / Tier:** leave empty.
- **Review:** "no dots" is ticked by itself. 113 need a decision:
  1. Show **Needs a decision** (113) → Code system → **ICD-10-CM** → **Set code system** (65
     codes are also HCPCS codes; the caption says every code is ICD-10-CM).
  2. Show **Needs a decision** (48) → **Whole category for all shown**.
- **After publishing:** as Michigan: "(no category)" by code, chapter overrides.

## 5. Montana (MT): updated

- **File:** `MT.pdf`. **Title:** DPHHS Medically Frail Condition List. **URL:**
  `https://dphhs.mt.gov/assets/medicaidchanges/DPHHSMedicallyFrailCodeList_092926.pdf` (same URL as
  before). **Date:** 2026-12-07 ("Updated as of December 7, 2026").
- **Table:** one, **Pages 1–7**, 314 rows. The headers changed, so no saved profile applies.
- **Columns:** Medically Frail IFC Category → **Category**; Condition Name → **Subcategory**;
  Code → Code; Code Name → Description. These are the guesses.
- **Qualification:** Same for every row → **Enough by itself**, **Stated by the state**.
- **Tier for every row:** leave empty. The tiers are gone.
- **Review:** 37 need a decision → **Whole category for all shown**. 0 cannot be read; the
  three `L89` ranges are now complete.
- **Optional fix:** 3 rows (`E84.0`, `E84.19`, `E84.8`) have the category "SID-SDD-SPD, SCMC". So
  that they count under both federal categories, search each code, click **Edit**, type
  `SID-SDD-SPD, SCMC` in **State's federal category**, and save.
- **New draft**, not a copy. The diff will show the tier change on every row; that is expected.
- **After publishing:** the categories "Blind/Disabled" (was "B") and "SID-SDD-SPD, SCMC" are
  new and need mapping in steps 7 and 8. "B" and "Impact on Ability to Work" disappear.

## 6. Maine (ME): new

- **File:** `ME.pdf`. **Title:** MaineCare Work Requirements Health Exemptions Code List.
  **URL:** `https://www.maine.gov/dhhs/sites/maine.gov.dhhs/files/inline-files/MaineCare-Work-Requirements-Health-Exemptions-Code-List.pdf`.
  **Date:** 2026-12-08 ("Date: 12.08.26").
- **Tables:** skip **Page 2** (5 rows: the summary of exemption categories, all "X"). Load
  **Pages 3–99** (4,439 rows).
- **Columns:** Code → Code; Code Type → Code system; Description → Description; Category →
  Category (the five federal names). These are the guesses.
- **Qualification:** Same for every row → **State doesn't say**.
- **Review:** 4,413 ready, 24 need a decision, 2 cannot be read.
  1. Show **Needs a decision** (24) → **Whole category for all shown**.
  2. Show **Cannot be read** (2):
     - `page 79, line 24`, code `47120, 47122, 47125, 47130CPT`: **Edit** → Code
       `47120, 47122, 47125, 47130`, Code system **CPT** → Save.
     - `page 77, line 17`, code `60–31420, 38720, 38724, 42415–42440, 41120–41155`: Maine's own
       print cuts off the start of the first range (probably `31360`, but the PDF does not show
       it). **Edit** → Code `38720, 38724, 42415–42440, 41120–41155` → Save, then **note** the lost
       range for the lead to ask Maine.
- 20 rows not in the CMS lists: keep them. The 43 pregnancy codes stay as Maine filed them
  (legal review item 15).
- **After publishing:** the five categories are the federal names; step 8 should guess each
  correctly. Confirm them.

## 7. Georgia (GA): updated, two files

- **Files and citations:**
  - `GA-A.pdf`. **Title:** Medical Frailty List Schedule A. **URL:**
    `https://dch.georgia.gov/document/document/medical-frailty-list-schedule-r1/download`.
  - `GA-B.pdf`. **Title:** Medical Frailty List Schedule B. **URL:**
    `https://dch.georgia.gov/document/document/medical-frailty-list-schedule-b0/download`.
  - **Date:** leave empty for both (none printed).
- **Tables:** one per file (**Pages 1–100**, 1,687 rows; **Pages 1–309**, 4,491 rows). Send
  both to the **same new draft**.
- **Columns:** Code → Code; Code Type → Code system; Description → Description; Yes/ No →
  Included (Yes/No); Rationale → Notes / rationale.
- **Careful:** both files have the same headers, so they share one saved column profile. Check
  the tier and qualification each time you open a file:

  | File | Tier for every row | Qualification (same for every row) |
  | --- | --- | --- |
  | GA-A | `Attachment A` | **Enough by itself**, Stated by the state |
  | GA-B | `Attachment B` | **Needs another code or documentation**, Stated by the state |

  Keep "Attachment A/B": the published version and Georgia's pathways page use those names.
- **Category for every row:** leave empty, as before.
- **Review, GA-A:** 75 need a decision → **Whole category for all shown**. Then the hand fix:
  **11 codes cut short by Georgia's print.** They show as "Ready", so nothing flags them. Show
  **All rows**, search `C7A.0` (21 rows), and **Edit** each of these 11 rows (page 30). The
  correct code is the one its description names:

  | Line | Printed | Description | Type this code |
  | --- | --- | --- | --- |
  | 2 | `C7A.01` | … of the duodenum | `C7A.010` |
  | 3 | `C7A.01` | … of the jejunum | `C7A.011` |
  | 4 | `C7A.01` | … of the ileum | `C7A.012` |
  | 7 | `C7A.02` | … of the appendix | `C7A.020` |
  | 8 | `C7A.02` | … of the cecum | `C7A.021` |
  | 15 | `C7A.02` | … of the sigmoid colon | `C7A.025` |
  | 16 | `C7A.02` | … of the rectum | `C7A.026` |
  | 21 | `C7A.09` | … of the thymus | `C7A.091` |
  | 22 | `C7A.09` | … of the stomach | `C7A.092` |
  | 23 | `C7A.09` | … of the kidney | `C7A.093` |
  | 30 | `C7A.09` | Malignant carcinoid tumors of other sites | `C7A.098` |

  These are the codes the July list had. Leave `C7A.00`, `C7A.019`, `C7A.022`–`C7A.024`,
  `C7A.029`, `C7A.090`, `C7A.094`–`C7A.096` as they are.
- **Review, GA-B:** 125 need a decision → **Whole category for all shown**. The summary says 1
  row without a code (`page 72, line 5`, "Nonsuicidal self-harm"): it is not sent, as before.
- 2 + 3 rows are not in the CMS lists (`G41`, `B21`; `R57.2`, `T52.8X2A`, `T52.8X2S`): keep.
- **After publishing:** "(no category)" keeps its mappings and chapter overrides. Check step 8
  for anything new.

## 8. Utah (UT): new

- **File:** `UT.pdf` (514 pages; reading takes a few seconds). **Title:** Medically Frail
  Codeset. **URL:**
  `https://obbba-support.medicaid.utah.gov/wp-content/uploads/2026/10/DiagnosesforMedicallyFrail_10.2026-1.pdf`.
  **Date:** 2026-10-08.
- **Tables:** skip **Page 1** (the 7 glossary rows). Load **Pages 2–465** (diagnoses) and
  **Pages 466–514** (service codes) into the same draft.
- **Diagnoses (Pages 2–465), 20,349 rows:**
  - Columns: Code → Code; Description → Description; **Section → Category** (change it from
    Ignore); Section note → Notes / rationale; Tier → Tier.
  - Qualification: **From a column's value**, read from the **Tier column**: `Tier 1` →
    **Enough by itself**; `Tier 2` → **Needs another code or documentation**. **Stated by the
    state.** The page warns that "(blank)" has no qualification: that is the 134 "Cardiology 2"
    rows (fixed in the draft, below).
  - Review: "no dots" is ticked by itself. 158 need a decision:
    1. Show **Needs a decision** (158) → Code system → **ICD-10-CM** → **Set code system** (99
       codes are also HCPCS codes; every section says ICD-10-CM).
    2. Show **Needs a decision** (59) → **Whole category for all shown**.
    - 53 not in the CMS lists (the retired `S06` set and `T404X1A`): keep.
- **Service codes (Pages 466–514), 1,860 rows:**
  - Columns: Code → Code; Description → Description; **Codeset → Code system** (change it
    from Ignore); **Section → Category** (change it from Ignore).
  - With Codeset set, the new systems read by themselves: 55 ICD-10-PCS, 15 place of service, 16
    type of bill, 68 revenue codes, and 1,410 CPT codes in "HCPCS" rows. Review: all 1,860
    ready. Without that change, 70 rows cannot be read.
  - Qualification: Same for every row → **Supporting only**, **Stated by the state** ("Qualifying
    Service Code Types (for Tier 2 Combinations)").
- **In the draft:** Edit entries → **Category** = "Cardiology 2 Diagnoses (ICD-10-CM)" (134) →
  Change **Qualification** → **Needs another code or documentation** → Preview (134 rows) →
  Apply. Then, with the same filter, Change **Tier** → New tier `Tier 2` → Preview (134 rows)
  → Apply. The section heading has no "Tier", so the Tier column left them empty; its note ("In
  combination with … SCMC Services") is what makes them Tier 2.
- **After publishing:** 43 diagnosis categories plus 5 service groups. The Tier 1 and Tier 2
  sections of a topic are separate categories, named as Utah wrote them. Step 8 guesses ADL, BD,
  DMD, SUD, cancer, neurological, immunology and infectious sections; map the rest by hand.

## 9. North Carolina (NC): new

- **File:** `NC.xlsx`. **Title:** NC Medicaid Medically Frail Code List (effective January 1,
  2027). **URL:** `https://medicaid.ncdhhs.gov/media/16377/download?attachment`. **Date:**
  2026-12-04, the day NC posted it. The printed date, 2027-01-01, is in the future, and the
  form refuses future dates.
- **Tables:** **Tier 1 Code List** (24,377 rows) and **Tier 2 Code List** (239 rows), same draft.
- **Columns** (the guesses): Code Type → Code system; Code → Code; Description → Description;
  Medically Frail Category → Category; Effective Date and End Date → Ignore.
- **Qualification and tier:**

  | Sheet | Qualification (same for every row) | Tier for every row |
  | --- | --- | --- |
  | Tier 1 | **Enough by itself**, Stated by the state | `Tier 1` |
  | Tier 2 | **Needs another code or documentation**, Stated by the state | `Tier 2` |

- **New code systems** read from the Code Type column by themselves: 11,169 SNOMED CT, 44
  LOINC, 170 ICD-10-PCS, 37 MS-DRG. Nothing to set.
- **Review, Tier 1:** 24,162 ready, 177 need a decision, 38 cannot be read.
  1. Show **All rows** → **Use the category as the state's federal category (24,377 rows)**.
     NC's category names the federal categories in the law, so every row keeps the ones NC
     named; the 228 rows with two or three joined by " / " ("Serious or Complex Medical
     Condition / Physical/IDD") keep all of them. No row gets a flag.
  2. Show **Needs a decision** (177) → **Whole category for all shown**.
  3. Show **Cannot be read** (38), then fix them in this order:
     - **4 SCOS rows** (`17`, `21`, `41`, `47`, "PRTF"): search `PRTF` (4 rows) → Code system
       **Other** → **Set code system**. They stay on the list as NC's service categories.
     - **3 HCPCS codes labelled CPT** (`G0378`, `T1019`, `T1021`): search each, Code system
       **HCPCS Level II**.
     - **2 ICD-10-PCS codes cut short:** `0FY0` (liver transplant): **Edit** → Code
       `0FY00Z0-0FY00Z2`. `0FYG` (pancreas transplant): Code `0FYG0Z0-0FYG0Z2`. Each range holds
       the three transplant codes (allogeneic, syngeneic, zooplastic). If unsure, drop and
       note.
     - **`G000`** ("Mrs 90 days post stk"): not a code. Drop and note.
     - **28 CPT codes with a modifier** (`90785-HG`, `99221-HF` …): the site cannot store a
       modifier. Typing the base code (`90785`) would make every `90785` claim count, which NC
       does not do. **Drop** each of the 28 (project lead, 2026-12-16). After the fixes above,
       Show **Cannot be read** lists exactly these 28. Note "28 CPT codes with HF/HG/HH
       modifiers (SUD programs) not loaded" in the watch item. `docs/sources.md` (North
       Carolina) names all 28 and gives the source note for the state page.
  - 254 not in the CMS lists (HCPCS and ICD codes NC still lists): keep.
- **Review, Tier 2:** Show **All rows** → **Use the category as the state's federal category
  (239 rows)**. Then 1 needs a decision → **Whole category**. 22 not in the CMS lists: keep.
- **After publishing:** 8 category values, 4 of them two or three federal categories joined
  with " / " ("Serious or Complex Medical Condition / Physical/IDD"). Every row carries the
  federal categories NC named (rule 1 in step 8), so step 8 has nothing to choose for them;
  still confirm its guesses for the category rows. The ADL category keeps NC's wording
  "significantly impairs".

## 10. Minnesota (MN): new, 9 sheets

- **File:** `MN.xlsx`. **Title:** Overarching Medical Frailty Code List. **URL:**
  `https://mn.gov/dhs/assets/mndhs_public-overarching-medical-frailty-code-list_11-23-2026_tcm1053-775913.xlsx`.
  **Date:** 2026-11-23.
- **Sheets to load** (all into one draft) and **sheets to skip:**

  | Load | Rows | Skip |
  | --- | --- | --- |
  | MN_Tier 1 SUD / DMD / ADL impair / SCMC | 59 / 27 / 121 / 480 | Background, MN Methodology (prose) |
  | MN_Tier 2 SUD ICD-10 / DMD ICD-10 / ADL impair ICD-10 | 448 / 186 / 1,183 | MN_Overarching Tier 1, MN_Tier 2 Overarching Diagnosis (copies without a category) |
  | MN_Tier 2 SCMC ICD-10 Master | 4,497 | Tier 2 SCMC ICD-10 by System--> (a divider) |
  | MN_Tier 2 Overarch Utilization | 1,189 | The 11 organ-system sheets (Neuro … Senses): subsets of the Master |

- **Columns** (the guesses): Code Type → Code system; Code → Code; Code Description →
  Description; on Utilization, Tier → Tier and the unnamed column → Ignore.
- **Category, tier and qualification** (no category column, so type the category):

  | Sheets | Category for every row | Tier for every row | Qualification |
  | --- | --- | --- | --- |
  | Tier 1 SUD and Tier 2 SUD ICD-10 | `Substance use disorder` | `Tier 1` / `Tier 2` | Tier 1: Enough by itself; Tier 2: Needs another code or documentation |
  | Tier 1 DMD and Tier 2 DMD ICD-10 | `Disabling mental disorder` | as above | as above |
  | Tier 1 ADL impair and Tier 2 ADL impair ICD-10 | `Physical, intellectual or developmental disability (ADL)` | as above | as above |
  | Tier 1 SCMC and Tier 2 SCMC ICD-10 Master | `Serious or complex medical condition` | as above | as above |
  | Tier 2 Overarch Utilization | `Tier 2 utilization codes` | (from its Tier column) | **Supporting only** |

  All **Stated by the state**. **Type each category exactly the same on the Tier 1 and the Tier
  2 sheet.** The 337 codes on both tiers then keep only the Tier 1 row when you publish
  (project lead, 2026-12-16), and show as enough by itself.
- **Review fixes, sheet by sheet** (the counts are with the guesses):
  - **Tier 1 SUD, DMD, ADL impair:** only bare codes (0 / 2 / 3) → **Whole category**.
  - **Tier 1 SCMC** (480 rows; the 16 section headings such as "Neurological" are skipped as
    rows without a code): 13 need a decision → **Whole category**. 5 cannot be read, all
    ICD-10-PCS codes cut short. **Edit** each Code (the ranges hold the transplant codes, as
    the full heart codes `02YA0Z0`–`02YA0Z2` on the same sheet do):

    | Row | Printed | Type |
    | --- | --- | --- |
    | 301 | `0BY` (lung) | `0BYC0Z0-0BYM0Z2` |
    | 314 | `0FY0` (liver) | `0FY00Z0-0FY00Z2` |
    | 315 | `0FYG` (pancreas) | `0FYG0Z0-0FYG0Z2` |
    | 344 | `0TY0` (kidney, right) | `0TY00Z0-0TY00Z2` |
    | 345 | `0TY1` (kidney, left) | `0TY10Z0-0TY10Z2` |

    Row 354, `34` (POS, hospice facility), reads as place of service by itself. Row 355,
    `065` (revenue, hospice): see "3-digit revenue codes" below.
  - **Tier 2 SUD ICD-10:** all 448 ready. 157 say "Code and description were in one cell, and
    have been split": nothing to do.
  - **Tier 2 DMD ICD-10:** 12 need a decision → **Accept flags for all shown** (4 descriptions
    with a line break), then **Whole category for all shown** (8).
  - **Tier 2 ADL impair ICD-10:** 5 → **Whole category**.
  - **Tier 2 SCMC ICD-10 Master:** 36 cells hold the code and the description together (rows
    2226, 2228, 2229 `R63.4 Abnormal weight loss`; 3091, 3092 `I27.0 (Primary Pulmonary
    Hypertension)`; 3652–3682 `G00.x – Bacterial meningitis`). The review splits them by
    itself, with the note "Code and description were in one cell". Check a few. 115 need a
    decision → **Accept flags for all shown** (14), then **Whole category for all shown**
    (101; the split cells add `A86`, `B59`, `I38`). 3 cannot be read: search `5A1D` (3 rows:
    hemodialysis, peritoneal dialysis, ultrafiltration, labelled CPT) → Code system
    **ICD-10-PCS** → **Set code system**.
  - **Tier 2 Overarch Utilization:** the review fixes 23 cells by itself: rows 548–558
    (`054–055 (nervous system neoplasms)` → code `054–055`, the words as the description),
    697–701 (`77261–77263 (planning)` → code `77261–77263`, description "Radiation Oncology
    (planning)") and 1171–1177 (`0912 -` → `0912`, note "A dash after the code was removed").
    5 need a decision → **Whole category** (`Z49`, `Z94`, `Z74`, `Z99` and one leaf code). 5
    cannot be read:

    | Rows | Printed | Fix |
    | --- | --- | --- |
    | 103 | `B4034-4036, B4148` | Code `B4034-B4036, B4148` |
    | 116 | `B900` (HCPCS) | Code system **ICD-10-CM** (`B90.0`, sequelae of CNS tuberculosis) |
    | 304 | `S9485` (CPT) | Code system **HCPCS Level II** |
    | 721 | `93537956` (NDC) | Search `93537956` → **Pad 1 NDC to 11 digits** (`00093537956`; Washington's list has this NDC) |
    | 1170 | `99281–99285` (revenue) | Code system **CPT** (emergency department visits) |

  - **One silent error on Utilization:** row 237, `450`, labelled revenue, reads as revenue
    `0450` (emergency room), but its description is "Anesthesia for procedures on clavicle and
    scapula", which is CPT `00450`. **Edit** → Code `00450`, Code system **CPT**.
  - **3-digit revenue codes** (`065` on Tier 1 SCMC row 355; `069`, `082`, `083`, `084`, `085`,
    `088` on Utilization rows 517–522): Minnesota means the family (`065X`). **No fix needed
    once `v0.15.1` is live**: they then read as the 065X family. Before that, drop these 7 rows.
- **In the draft:** Tier 1's ICD-10 codes are "stated"; Minnesota's sentence names only ICD-10
  codes, so its other Tier 1 codes are inferred. Edit entries → **Sheet** = MN_Tier 1 SCMC,
  **Code system** = CPT → Change **Qualification basis** → **Inferred** → Preview → Apply.
  Repeat on that sheet for HCPCS Level II, ICD-10-PCS, Place of service and Revenue code; on
  MN_Tier 1 ADL impair for CPT and HCPCS Level II; and on MN_Tier 1 DMD for HCPCS Level II.
- **After publishing:** 5 categories. Step 8 guesses the four federal ones; map
  "Tier 2 utilization codes" by hand (State's own category is one choice; ask the lead).

## 11. Nevada (NV): new, a draft list

- **Publish only if the project lead agrees:** Nevada calls this a draft and an update is
  expected.
- **File:** `NV.pdf`. **Title:** Nevada Medical Frailty Code Set (draft 10/8/26). **URL:**
  `https://www.nevadamedicaid.nv.gov/contentassets/0d240b544690472992eaf21404abb6db/nevada_medical_frailty_code_set_draft_10_8_26.pdf`.
  **Date:** leave empty (no date printed; "10/8/26" is in the file name only).
- The PDF prints no title or state name, so the draft checks cannot confirm the state. Type
  `NV` when asked.
- **Table:** one, **Pages 1–75**, 4,301 rows (4,299 mapped; 2 rows without a code are skipped).
- **Columns** (the guesses): Description → Description; Code → Code; Code Designation →
  Qualification; Medical Frailty Category → Category; Code System / Code Type → Code system.
- **Qualification:** Nevada does not say what the designation means. The project lead decided
  (2026-12-16) to read it Louisiana's way, since this is Louisiana's template: **From a
  column's value** → Qualification column: `0` → **Enough by itself**, `1` → **Needs another
  code or documentation**, `2` → **Supporting only**, with **Inferred by this site**. 100 codes
  appear with two designations; on publish the "enough by itself" row wins.
- **Review, in this order.** Before you start: 3,985 ready, 228 need a decision, 86 cannot be
  read, 531 not in the CMS lists. (Dotted ICD-10-CM codes that Nevada labelled "HCPCS Level II",
  such as `E10.10` and `Z47.31`, already read as ICD-10-CM: a code with a dot is never HCPCS.)
  1. Tick **ICD-10-CM codes have no dots**. (Nevada mixes both forms. Step 4 needs the box.)
  2. Show **Needs a decision** (228) → **Accept flags for all shown** (1 row, `M30-M31.*`) →
     **Whole category for all shown** (227).
  3. **The short NDCs (63 rows).** Show **Cannot be read**, search `Oud #4` (63 rows, pages
     68–69). Excel dropped their leading zeros. Code system → **NDC** → **Set code system** (one
     of them is labelled "Other Clinical/Administrative Code"), then **Pad 63 NDCs to 11
     digits** (`54017713` → `00054017713`). The search then shows none. All 63 padded codes are
     on Washington's list, so the padding is safe.
  4. Clear the search. Show **Cannot be read** (23 left: undotted Z-codes labelled HCPCS and
     wildcards labelled drug class) → Code system → **Guess from each code** → **Set code
     system**. 0 should be left.
  5. Show **Not in the CMS lists** (531) → Code system → **Guess from each code** → **Set code
     system**. The undotted ICD-10-CM codes Nevada labelled "HCPCS Level II" become ICD-10-CM.
     204 rows now ask "ICD-10-CM or HCPCS?".
  6. Show **Needs a decision** (204) → Code system → **HCPCS Level II** → **Set code system**.
     These are HCPCS codes CMS does not list (`J9001`, `E0136`, `L1811` …).
  7. **10 undotted ICD-10-CM codes read as HCPCS without any flag** (they are valid in both
     lists, and the row says HCPCS). Show **All rows**, search each term below, and set Code
     system **ICD-10-CM** for the rows shown (each is a diabetes, neuropathy, pain or psoriasis
     diagnosis):

     | Search | Rows | Search | Rows |
     | --- | --- | --- | --- |
     | `E0900` | 1 | `E1301` | 2 |
     | `E0959` | 1 | `G9009` | 1 |
     | `E0969` | 1 | `G9050` | 1 |
     | `E1029` | 1 | `L4050` | 1 |
     | `E1300` | 1 | | |

  8. **3 MS-DRGs labelled "Other"** read as revenue codes. Search `Major chest procedures` (3
     rows: `163`, `164`, `165`) → **MS-DRG**; search `Mastectomy performed` (2 rows) →
     **MS-DRG**.
  - The 7 rows with "Other Clinical/Administrative Code" are guessed from the code; after
    step 8 they are right (3 DRGs, the NDC of step 3, `912` revenue, `U07.1`, `U09.9`
    ICD-10-CM).
  - 19 FDB MedID, 110 drug class and 26 MS-DRG rows read from the column by themselves.
  - After step 8: 4,299 ready, 235 not in the CMS lists (Nevada's own codes: keep).
- **In the draft, merge the spelling variants:** Edit entries → **Category** = "Physical
  Intellectual Developmental Disability" (170) → Change **Category** → New category `Physical
  Intellectual or Developmental Disability` → Preview (170 rows) → Apply. Then **Category** =
  "Diabling Mental Disorder" (77) → New category `Disabling Mental Disorder` → Preview (77) →
  Apply.
- **"Serious or Complex Medical Condition\*"** (78 rows, all pregnancy, designation 0): keep
  them as Nevada filed them (project lead, 2026-12-16): their own category, named as Nevada
  wrote it, and in step 8 map it to **Serious or complex medical condition**. Nevada does not
  explain the asterisk; legal review item 15 covers pregnancy codes.
- **After publishing:** 6 categories, the federal names; step 8 should guess them.

## Louisiana (LA): switch the mislabelled MS-DRGs

Louisiana is already published. Its PDF has no code-system column, so its 3-digit MS-DRG codes
were read as revenue codes. They show as `0054` (revenue), while their description is a DRG
title ("Nervous System Neoplasms with MCC"). Migration 0021 (`v0.15.1`) does not change
Louisiana's rows, so fix them by hand with the copy-and-edit flow:

1. **Versions** → choose Louisiana → **Copy vN to a new draft** on the published version.
2. **Edit entries** → **Code system** = Revenue code. Read the descriptions. The DRGs are the
   rows with DRG titles: `054`, `055`, `064`, `065`, `066`, and others of the same kind. Some
   have no leading zero (`652` "Kidney transplant", `653` "Major bladder procedures with MCC").
   Nevada's list, made from Louisiana's template, has DRGs 54, 64–66, 163–168, 582–585,
   652–654, 682–686, 820–822 and 837–840; check those first.
3. For each DRG row: **Edit** → Code system **MS-DRG** → Save. A search narrows the rows
   (`MCC`, `transplant`, `procedures`). If every row a search shows is a DRG, change them
   all at once: Change **Code system** → **MS-DRG** → Preview → Apply.
4. Revenue codes stay revenue codes. A 3-digit revenue code without a leading zero (`912`,
   `905`, `116`) still means `0912`. Judge by the description, not the number.
5. Download the diff: it must list only code-system changes. Publish as usual.

Minnesota's `065`-style codes need no fix after `v0.15.1`: they read as the 065X family.

## New code systems: what is automatic

| System | States | Set by |
| --- | --- | --- |
| SNOMED CT, LOINC | NC | The Code Type column |
| ICD-10-PCS | NC, MN, UT | The code-system column (UT: only after Codeset → Code system) |
| Place of service | MN, UT | The same |
| Type of bill | UT | Codeset → Code system |
| FDB MedID | NV | The code-system column |

None of them is ever guessed from the code's shape. A row without its column's word cannot
get one. Fix it with **Edit** → Code system, or set it for the rows shown.

## Watch items to add (Admin → Watch dates)

| Title | Kind | State | Due | Why it matters |
| --- | --- | --- | --- | --- |
| Nevada's final code set | State list | NV | Repeat every 30 days | The loaded list is the 10/8/26 draft |
| MassHealth comment period ends | State list | MA | 2027-01-15 | The list is preliminary; feedback is considered for early 2027 |
| NC Tier 2 list finalized | State list | NC | Repeat every 30 days | NC says Tier 2 "is not fully finalized" and will be built out in 2027 |
| Montana's updated appendices | State list | MT | Repeat every 14 days | DPHHS says updated appendices for the court ruling will be published shortly |

Add the "drop and note" items from this guide (Maine's cut-off CPT range, North Carolina's
`G000` and 28 modifier codes, any NDC or PCS code you dropped) to the matching state's item.

## Would be easier with software

Done on 2026-12-16 (project lead's approval), and used in the sections above:

- **Nevada, 63 short NDCs:** **Pad N NDCs to 11 digits** in the review's actions for the rows
  shown (NDC rows of 1 to 10 digits only).
- **Nevada, ICD-10-CM codes silently read as HCPCS:** a code with a dot is never HCPCS or CPT;
  it reads as ICD-10-CM, silently, as CPT in a "HCPCS" row does. 10 undotted rows are still
  hand fixes (Nevada step 7).
- **Minnesota, 36 + 23 cells with code and description or a trailing dash:** split by the
  review when the whole cell cannot be read (after one space, " – " or "(…)"; a lone dash is
  removed).
- **North Carolina, 228 rows naming two or three federal categories with " / ":** the state's
  federal category cell splits on " / " when every piece is a category, and **Use the
  category as the state's federal category** fills that cell from the category for the rows
  shown.
- **Utah, 134 "Cardiology 2" rows without a tier:** **Change → Tier** in the draft editor.

Still by hand:

- **North Carolina, 28 CPT codes with modifiers:** 28 drops. The review has no bulk drop, and
  the site has no modifier field.
- **Utah, 48 categories with "Tier 1/Tier 2 Diagnoses (ICD-10-CM)" in the name:** step 7
  needs each one mapped.
