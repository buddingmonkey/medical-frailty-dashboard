# Ingestion

Admins load a state's list after deployment from PDF, Excel/CSV or loose JSON. Parsing runs
**in the admin's browser**. The Worker only receives rows that already pass the zod schema, and
validates them again.

## Flow

```
1. Pick state ─► 2. Upload file(s) ─► 3. Parse in browser ─► 4. Map columns ─► 5. Review rows
                     │ (original to R2,                          │                    │
                     │  sha256 recorded)                         ▼                    ▼
                     │                                  auto-clean fails? ──► AI cleanup (optional)
                     ▼
6. Send rows to a draft version (chunks of ≤ 500) ─► 7. Checks + diff ─► 8. Publish ─► 9. Map categories
```

1. **Pick the state** and say whether this **replaces** the whole list (the normal case) or
   **adds** a source to the current draft (e.g. Georgia's Attachment A + B are one version).
2. **Upload.** The original file goes to R2 unchanged as evidence. The browser computes its
   SHA-256. If that hash matches a source already stored for the state, warn: "This file was
   already loaded on <date> as version N".
3. **Parse** with the adapter for the file type (below) into `RawRow[]`: a list of string
   cells plus page/sheet/row locators.
4. **Map columns.** The adapter guesses which column is code, code system, description and
   category from the header text. The admin confirms or changes it. Saved per state as a
   "column profile" so the next upload from the same state is one click. The profile also
   says how `qualification` is set: one value for the file, per tier, or from a column value
   (LA "Code Designation" 0/1/2), and whether that is `published` or `inferred`.
5. **Review.** A table shows each normalized row with flags (unknown code shape, ambiguous
   code system, wildcard, truncated range, duplicate, description that runs onto two lines).
   The admin can edit cells, drop rows or mark a flag as accepted. Details in "Review" below.
6. **Send to a draft.** Rows are posted in chunks so each request stays well under Workers
   CPU limits.
7. **Checks and diff** (next section).
8. **Publish** with the confirmation the checks ask for.
9. **Category mapping.** Publishing stores an automatic federal guess for each new state
   category (below); the admin confirms it on `/admin/categories` and maps the category to
   comparison (unified) categories on `/admin/mappings`. Until confirmed, a federal mapping
   shows as "Not yet classified" and an unapproved comparison mapping as "Not yet reviewed".

## Review

`buildReview` (`packages/shared/src/review.ts`) runs `parseCodeCell` on each mapped row, with
the admin's edits applied, every time something changes; `ReviewTable.vue` shows the result.
Each row ends up in one of four states:

| Status | Meaning | What the admin does |
| --- | --- | --- |
| Cannot be read | `parseCodeCell` returned a problem (unrecognized code, truncated range, ...) | Edit the code (or its code system), or drop the row |
| Needs a decision | An open flag | `category_scope`: **Whole category** or **This code only** (sets `includes_children`). `system_ambiguous`: **ICD-10-CM** or **HCPCS**. `mixed_wildcard_range`, `multiline_description`: **Accept** |
| Ready | Nothing open | Nothing; notes (wildcard, duplicate, code system from the CMS lists, not in the CMS list) are shown but never block |
| Dropped | The admin dropped it | Restore if needed |

- **Code system** comes from, in order: the admin's edit, the source's code-system column
  (`codeSystemFromText`: "ICD-10", "CPT", "Revenue Code", "DRG", "SNOMED", "LOINC", "POS",
  "TOB", "MedID", ...; unknown text is noted and the code's shape decides), the code's shape.
  A "HCPCS" column also holds CPT (HCPCS Level I) codes: they are read as CPT (UT). A code
  with a dot is never HCPCS or CPT: in such a row, a cell that reads by shape as ICD-10-CM
  only is ICD-10-CM (NV: `E10.10` under "HCPCS Level II" had read as the HCPCS code E1010).
  Both readings are silent, like any code system read from the code's shape.
- **Code and description in one cell** (MN `T40.0X1A        Poisoning by …`): when the code
  is followed by 2 or more spaces or a tab, and the description cell is empty, the review reads
  the code and moves the rest to the description, with a note. When the whole cell cannot be
  read, it also splits after one space, with an optional dash or in parentheses (`R63.4
  Abnormal weight loss`, `A86 – Viral encephalitis`, `054–055 (nervous system neoplasms)`),
  if the code part reads as exactly one code or range and the rest has a 3-letter word and no
  word that reads as a code (`F20 (excluding F20.81)` stays a problem). With a description
  already there, only words in parentheses are added to it ("Radiation Oncology (planning)").
  A lone dash after the code (`0912 -`) is removed, with its own note.
- **Written without dots** (NE): a checkbox, first guessed from the file (`guessUndottedIcd`:
  more 6–7 character undotted ICD-10-CM codes than dotted codes).
- **CMS code lists.** The page looks up every exact ICD-10-CM and HCPCS code in `ref_codes`
  (`POST /api/admin/ref-codes/lookup`, 1,000 per request, each code once per page visit).
  When only one list has an ambiguous code, the review settles it (NE: 1,602 open questions
  → 102). Codes that are not in their system's list get a note and a "Not in the CMS lists"
  filter: LA's drug classes (`H2G`), outdated codes (NE `T40.4X1A`).
- **Bulk actions** apply to every row the filters show (status, category / subcategory,
  search in code, description or page): set the code system (LA Pharmacy → Drug class,
  NH's "DRG Codes" sheet → MS-DRG),
  answer the category question, accept flags, **pad NDCs to 11 digits** (`padShortNdc`: NDC
  rows of 1 to 10 digits only, an admin's choice; `codes.ts` never pads a bare short NDC), and
  **use the category as the state's federal category** (rows with no federal category cell
  whose category reads fully as law categories, NC). The state's federal category cell splits
  on ";", and on "," or " / " when every piece is a category (`parseStateFederalCell`).
- **Edits** are kept per row key (the locator, `#2` for a repeat) and start over for each
  new table. A row's edit holds only the fields that differ from the file.

## Checks before publishing

`GET /api/admin/drafts/:id/checks` returns a report that the publish screen shows. Each check
is **block** (publish disabled), **confirm** (the admin must tick it and, for the strongest
ones, type the state code), or **info**.

| Check | Level |
| --- | --- |
| Draft has 0 rows | block |
| A part has fewer entries stored than the browser announced (an upload that stopped half way) | block (send that part again) |
| More than 2% of rows fail schema validation or have an unparseable code | block (fix or drop them first) |
| Draft state ≠ the state named in the file (e.g. the header says "Montana" but the draft is for NE) | confirm, typed |
| Rows removed vs published ≥ 30%, or row count changes by ≥ 50% | confirm, typed |
| Code systems present in published but missing from the draft (e.g. all CPT codes gone) | confirm, typed |
| State categories present in published but missing from the draft | confirm |
| More than 10% of ICD-10-CM codes are not in `ref_codes` (wrong file, or a code set from the wrong year) | confirm |
| Rows the source marks as excluded (e.g. GA "Yes/No" = No) | confirm (they are stored with `attributes.included=false` and never shown as frail codes) |
| Duplicate entries (same code + category) | info (deduplicated automatically) |
| Rows still flagged in review | confirm |
| Same source file hash as the published version, and the diff has no changes at all | confirm ("nothing changed?") |
| Summary: added, removed, changed description, changed category, per code system | info |

**Implementation:** `runChecks` and `verifyConfirmations` in `packages/shared/src/checks.ts`
(pure functions; one test per row above). Definitions the table leaves open:

- A **code** is its code system, match kind, code and range end. The same code under two
  categories (MT `Z74.09`) is one code; moving it to another category is "category changed",
  not a removal plus an addition. A range `32851-32854` and an exact `32851` are different
  codes. A code whose qualification (or its basis) changed is "qualification changed"; before
  and after show the public labels, with the basis only when the basis changed.
- **Invalid share** = invalid rows ÷ (valid + invalid rows). "Removed" = published codes the
  draft lacks ÷ published codes. "Row count change" compares entry rows.
- **Unknown ICD-10-CM** counts distinct codes, wildcard prefixes and range ends.
- A **duplicate** is the same code under the same category, subcategory and tier (GA lists some
  codes in both Attachment A and B; those are two tiers, not a duplicate). Publish keeps the
  first and deletes the rest.
- **Typed confirmations** must match the draft's state code (case and spaces ignored).
- The report **token** (publish only what was checked) is part of the publish route (roadmap
  M2 step 8).

The admin downloads the diff as CSV if they want to check it offline. The report is stored in
`dataset_versions.check_report_json` (its diff keeps the first 1,000 changes, so a large list
stays under D1's 2 MB row limit; totals and checks stay whole), and publishing requires the report's token, so the admin
cannot publish rows that changed after the checks ran.

## Sending to a draft (`SendToDraft.vue`, `/admin/drafts/:id`)

- `toDraftEntries` (`packages/shared/src/drafts.ts`) turns the review into entries: one per
  code (a cell with `33230 and 33240` gives two), dropped rows left out, rows that cannot be
  read counted as invalid. Open review flags travel in `attributes.flags`; GA's "Yes/No" in
  `attributes.included`; the rationale in `attributes.notes`; LA's raw designation in
  `attributes.qualificationValue`. Column roles `Included (Yes/No)` and `Notes / rationale`
  read these from the file. The role `Federal category (the state's own)` (Indiana) goes to
  `stateFederalCategories`, stored in `entries.state_federal_categories`.
- The **source document** is found by the file's SHA-256 among the state's stored files; a
  file not stored yet must be stored on "Source files" first (its title, URL and date are the
  citation). A pasted table picks a stored file by hand.
- The **part** is the parser's table name (`Pages 2–294`, `Sheet1`, `Pasted table`). One file
  can give several parts (NE's PDF: the ICD table and the CPT/HCPCS page); sending a part
  again replaces only that part. A draft can hold parts of several files (GA A + B).
- **States named in the file** (`findNamedStates`): the file name, the PDF's title text
  (lines before the first table, `titleText` from the PDF adapter), table names, headers and
  the first 10 rows. Longer names win ("West Virginia" is not also Virginia).
- Upload: create the draft (if new) → `PUT` the part → `POST` rows in chunks of 500. A failure
  shows the error; sending again starts that part over in the same draft.
- The draft page shows the parts, the checks by level, the diff per code system, a paged list
  of changes, a CSV download (cells that start with `=`, `+`, `-` or `@` get a leading `'` so
  a spreadsheet does not run them), and Discard.

Publishing, rollback and backups are described in `docs/data-model.md` ("Replacing a state's
list").

## Correcting a published list

A list published with a mistake the rows already show (NH, 2026-12-03: the DX Codes sheet's
Y/N column read the wrong way round) is fixed in a copy, without reading the file again.
Schemas: `packages/shared/src/draft-edit.ts`; routes: `apps/api/src/routes/admin/draft-entries.ts`
and the copy in `drafts.ts`.

- **Copy**: `POST /api/admin/drafts` with `fromVersionId` (a published or superseded version of
  the same state). The server copies every entry (all columns but `id` and `version_id`), the
  version's sources, and one `draft_parts` row per (source, part) with `expected_entries` equal
  to what was copied, so "upload stopped half way" stays quiet. Invalid-row counts and named
  states come from the old part. Audit `draft.copy`. A state may have more than one open
  draft, as with any draft. Until a row changes, the checks ask to confirm "same files as the
  published version"; after an edit the diff shows it and they no longer ask.
- **List**: `GET /api/admin/drafts/:id/entries` filters by part, state category and
  subcategory, code system, qualification, the source's qualification cell
  (`attributes_json.qualificationValue`) and a text search (`q`), 200 rows a page at most. Each
  facet counts its values under every other filter, not its own.
- **Bulk**: `POST /api/admin/drafts/:id/entries/bulk` with the same filter and `set`
  (qualification, basis, code system, category, subcategory, tier) or `drop: true`; `preview: true`
  counts without writing. One request is one batch. Rows that already hold the new values are
  not counted. A new **code system** reads each raw code again (`recodeEntry`: shape and
  padding); rows it does not fit are left unchanged and listed (`misfits`), the rest change. A
  **drop** lowers each part's `expected_entries` by the rows it drops. Audit `draft.edit`
  (filter, set or drop, count).
- **One row**: `PATCH /api/admin/drafts/:id/entries/:entryId` (the bulk fields, the raw code,
  the published description) and `POST …/:entryId/drop`. A new raw code must read as exactly
  one code. Audit `draft.edit_row`.
- Every write needs status 'draft' (checked again inside each statement) and clears the stored
  report. The checks' token now covers each entry's edited fields (tier included), so an edit after the checks
  ran means running them again. Publish is unchanged. A qualification fix shows in the diff as
  "Qualification changed", one line per code.
- **Screens**: **Versions → Copy vN to a new draft** (published and earlier versions), then the
  **Edit entries** section of the draft page (`DraftEntryEditor.vue`, its own chunk): filter
  menus from the facets, **Change the rows shown** (preview, then apply), and per-row Edit and
  Drop.

## Parser adapters (`apps/web/src/ingest/`)

Each adapter: `(file: File) => Promise<RawTable[]>` (one table per PDF page group or Excel sheet).

| Adapter | Library | Notes |
| --- | --- | --- |
| `xlsx` | `read-excel-file` (npm, MIT, pinned), its `/web-worker` build | Chosen over SheetJS by the project lead (2026-11-01): SheetJS CE is only on its own CDN, and the npm `xlsx@0.18.5` is unmaintained with known CVEs. Every sheet becomes a table; numbers are kept as the cell's text (`parseNumber`), dates as `YYYY-MM-DD`. The header is the first of a sheet's first 50 rows with a code column (at least two cells, a short code cell), so a title block above the table (Connecticut) is skipped; the non-blank rows above it become `titleText` for the state-name check, and the parse summary counts them (CSV, text and pasted tables follow the same rule). Old `.xls` is not supported |
| `csv` | native (`apps/web/src/ingest/parse.ts`) | RFC 4180 quoting, one linear pass, no regexes. `.txt` is read as tab-separated |
| `pdf` | `pdfjs-dist` (pinned, legacy build), in a worker it starts from ours | See "PDF adapter" below |
| `json` | native | Accepts an array of objects with any keys; column mapping step decides which key is what |
| `paste` | native | Paste a tab-separated table straight from a spreadsheet |

Limits: 25 MB per file, 2,000 PDF pages, 100,000 rows, 100 columns. Parsing runs in a Web
Worker (`worker.ts`, started by `run-parser.ts`; module format, so pdf.js's 1.7 MB chunk loads
only for a PDF) so the page stays responsive and pdf.js runs
off the main thread; where there is no `Worker` (jsdom tests) the same adapters run directly.

### PDF adapter

`pdf.ts` extracts each text run (text, x, y, width, height, font); `pdf-layout.ts` rebuilds
the tables. Tested on synthetic pages and on real pages of the seed states and of the
2026-12-16 batch (GA, MT, NV, ME, UT, MA, MI; `fixtures/pdf-pages-*.json`, text runs only,
written by `fixtures/pdf-pages.make.test.ts`).

1. **Lines:** runs whose baselines are within half a text height.
2. **Page headers and footers:** a line among the top or bottom three of a page that repeats,
   the same apart from its numbers, at the same height on at least half the pages is dropped,
   with the lines between it and the page edge (MI "Rev. 12/8/26 | Page 3 of 142 | SUBJECT TO
   CHANGE", ME "Version: 1" and the section name under its footer). A table header is never
   dropped this way.
3. **Header:** a line with two or more cells, one naming a code column (`guessColumnRoles`),
   above the first line holding a code (GA data lines say "ICD-10-CM"). If there are more, the
   one with the most cells wins (ME prints a note, "CPT Codes … preceding characters are
   included.", above its header). Header text on other lines joins it if it is in the header's
   font and has no code: one line just above, closer than a line height, and up to two lines
   below. A run goes to the header cell it overlaps, or is a cell of its own: LA's "Code /
   Designation", MT December's "Medically Frail / IFC Category" (above and below the other
   labels, left of them). Lines above the header (titles, NE's chapter names) are skipped, and
   so are page-number lines and pages before the first header (NE's contents page). A header
   that repeats continues the table; a different one starts a new table (NE: ICD pages, then
   the CPT page).
   - **A first row that looks like header text:** GA-B prints some first rows in the header's
     font right under it (page 73), or puts the first rationale line on the header's own line
     in the body font (page 182). While a table is open, the reading of the header that matches
     its header wins (without the lines below, or without the runs in another font), and the
     rest is the first row. Before round 2 this split GA-B into 10 tables.
   - **Two header cells in one run:** NV's PDF has "Code DesignationMedical Frailty Category" as
     one run. If the data starts a column at the run's start and another inside it (on half the
     page's lines), the run splits at the word boundary nearest that column: after a space, or
     between a lower- and an upper-case letter.
4. **Columns, per page:** left-aligned cells start at the column edge, so the x where runs
   start cluster there; centred cells (ME, printed from Excel with centred columns) have
   centres that cluster instead, and starts that spread. The clusters on the most lines win; a
   run counts for one cluster only, and ties go to the cluster nearest the header's or the
   previous page's columns. Headers do not set the edges because LA centres them (its "Code"
   header starts 29 pt right of the codes), and GA's columns move from page to page. A run
   goes to the centred column it is centred in, or else to the last column that starts at or
   before it, so GA's centred codes and LA's one code printed far right still land in the code
   column. Runs that touch (no gap) are one cell's text, not a new column: GA-B page 303 prints
   "ICD-1" "0-CM", and a line-end hyphen is often a run of its own ("self" "-"), which would
   otherwise land in the Yes/No column. LA's printer sometimes wrote two cells as one run ("…
   5HT M H7X", "0 Bronchiectasis"): a run that crosses into an empty column is split at the
   space nearest the edge, only if the split leaves a code on the right or one word on the
   left. NV glues some codes to the description ("… descriptor.61607"): a code after a full
   stop, near the code column's edge, is split off too. Text that overflows under the next
   column (clipped on paper) stays whole.
5. **Rows:** one per line with a code. A code ending in a comma, hyphen or "and" on a line of
   its own continues ("33927, 33928, 33929," / "33935, 33945"), also past a line without a code
   when the next code is alone on its line (MT December's centred "L89.500-" / row /
   "L89.529"); NE's "E09.349," has a description on its line, so it is a stray comma. **A code
   too long for its cell wraps** (GA-A: "C50.01" on one line, "1" on the next, with the rest of
   the row): a code cell of one or two characters, right below a code whose line lacks cells
   this line has, is the end of that code ("C50.011"). Both halves look like codes ("C50.01" is
   a real header code), so the end must be too short to be one, and NV's two-digit DRGs, on
   full rows, stay rows. The lines without a code between two codes go to the row above, the
   row below, or rarely a row of their own. Each gap is split to make the rows most row-like:
   no value written twice ("Tier 1 … Tier 1 …"), no empty column that nearly every row fills,
   no cell that starts in lower case. The splits are chosen for the whole table at once
   (dynamic programming), because one file can mix alignments: MT September puts the code at
   the top of some rows and at the bottom of others. A row of its own is kept only when
   joining it would write a value twice (GA-B page 60 has a row with no code).
6. **Wrap direction** breaks ties: "above" (Excel's default bottom alignment: GA, NE), "below"
   (LA), or "center" (cells centred vertically: MT December, ME, UT), where each line without
   a code goes to the code line nearest it. It is detected from lower-case continuations, line
   spacing and page starts/ends; "center" when most lines without a code (60%) sit clearly
   closer to one neighbouring code line, about as often the one above as the one below. The
   admin can force it on the page ("Wrapped lines"), which also turns the per-gap weighing into
   a fixed rule.
7. **No header at all** (MA): if most lines from the first "CODE - DESCRIPTION" line on look
   like that, the file is read as a `Code | Description` table; the lines before it are the
   title, other lines are wrapped descriptions.
8. **Sections** (UT): a file whose header repeats below a code is printed in sections. The
   heading above each header (one to three one-run lines at the table's left edge, carried over
   a page break) becomes Section, Section note and Tier columns on every row below it, and the
   repeated headers are dropped.

Results on the full files (2026-11-02): GA-A 1,686 rows, GA-B 4,488 (one without a code), LA
2,526, MT 314, NE 8,146 ICD + 27 CPT/HCPCS rows; every column's values consistent (one tier
and category per MT row, LA designations only 0/1/2 or blank where the source is blank).
Reading LA's 73 pages takes under a second in Chromium.

Results on the 2026-12-16 files, before round 1 → after round 2 (rows; rows whose code cannot
be read):

| File | Before | After | Expected |
| --- | --- | --- | --- |
| GA-A | 1,754; 67 (all 67 wrapped codes split in two) | 1,687; 0 (67 of 67 joined) | 1,687 |
| GA-B | 4,491 in 10 tables; 1 | 4,491 in 1 table; 1 (the row with no code) | 4,491 |
| MT | 502 in 3 columns; 348 | 314 in 4 columns; 0 | 314 |
| NV | 4,301 in 4 columns; 412 | 4,301 in 5 columns; 71 (short NDCs, DRGs: the codes, not the reader) | about 4,300 |
| ME | 4,165 in 4 tables; 1,061 | 4,439 in 1 table (and the page-2 summary); 5 | 4,439 (pdf.js count of the Code Type cells) |
| UT | 22,313; 490; 15 of 401 centred two-line descriptions right (after round 1) | 22,209 (and the page-1 glossary); 77; 401 of 401 | |
| MA | could not be read | 6,571; 0 | 6,571 |
| MI | 5,754; 142 (footers) | 5,612; 0 | 5,612 |
| OH | 1,935; 0 | 1,935; 0 | 1,935 |

What is left for AI cleanup or a hand fix: 11 GA-A codes the state's print clipped (`C7A.01`
for `C7A.010` and others: real parent codes, so review must compare them with July); ME's 5 CPT
rows whose code cell lists several codes or ranges, two of them clipped or glued to "CPT"
(pages 77–88); NV's short NDCs and DRGs (codes, not layout); UT's 77 POS and TOB rows (code
systems). The summary and glossary pages (ME page 2, UT page 1) come through as small tables
the admin does not send.

Column mapping (`packages/shared/src/ingest.ts`): `guessColumnRoles` reads the header (tested
on the real GA, LA and MT headers), the admin confirms, and the profile is saved per state and
header layout (`column_profiles`). The qualification rule is one value for the file, or read
from the qualification or tier column, each value mapped by the admin; values left "Not set"
become `unknown`, and the screen lists them.

**Federal category (the state's own)** (role `stateFederal`, added 2026-11-13 for Indiana): for
a state that publishes, per code, which of the five federal categories it falls under. A header
like "Federal category" or "Federal categories" is guessed as this role, never as Category.
`parseStateFederalCell` (`packages/shared/src/state-federal.ts`) reads the cell: parts split on
";", each matched against the five labels and the law's words, ignoring case and punctuation
("Blind or disabled", "Substance use disorder", "Disabling mental disorder", "Physical,
intellectual or developmental disability", "Serious or complex medical condition"). An empty
cell is none. Text it does not know raises the review flag "State's federal category not
recognized": edit the cell in the row's Edit form, or Accept, which ignores the state's federal
category for that row. These categories decide the entry's federal categories ahead of
everything else (`docs/data-model.md`, "Federal categories").

## Category auto-mapping

1. An exact match against existing `category_mappings` for the state (re-uploads).
2. The keyword table in `packages/shared/src/categories.ts` (`autoMapCategory`), tested
   against every LA and MT category: `SMI`, `DMD`, `mental` → `disabling_mental_disorder`;
   `SUD`, `substance` → `sud`; `IDD`, `SID`, `SDD`, `SPD`, `ADL`, `developmental`,
   `intellectual` → `physical_idd_adl`; `SCMC`, `ESRD`, `cancer`, `transplant`, `diabetes`,
   `neurolog`, `immun`, `infectious` → `serious_complex_medical`; `B` (whole label), `blind`,
   `disabled`, `disability` → `blind_or_disabled`; `temporar`, `ability to work`, `frailty
   indicator` → `state_specific`. Keywords match whole words or word starts (`immun` does
   not match "community"). The first match in table order wins; if other keywords disagree,
   confidence drops to 0.5. The subcategory is used only when the category matches nothing.
   The earlier draft keyword `disab` would have mapped LA "Temporary disabling" to
   blind-or-disabled; it was replaced (2026-11-01).
3. Otherwise `unmapped`. Never guess silently: auto mappings show as "auto" in the admin
   until someone confirms them.

States that only group by ICD chapter (Nebraska) have no categories to map. For those, a
per-state default category (set by the admin) applies, plus per-chapter overrides.

**Built in M2 step 9.** Publish stores the keyword guess for every new category
(`method = 'auto'`, never over an existing mapping). `/admin/categories` lists the categories of
the published version and open drafts with their counts, the stored mapping or guess, and
"Confirm" per row or "Confirm all guesses"; confirmed mappings are `manual`. The default for a
state without categories is simply the mapping of its blank category ("(no category)").
Chapter overrides live in `chapter_mappings`. The rule, in `federalCategoriesOf()`
(`packages/shared/src/category-mapping.ts`): since M5 step 5b an entry placed in a published
unified category takes those categories' federal parents; for one placed nowhere, a chapter
override (ICD-10-CM entries only) wins, then the category mapping, else `unmapped`
(`docs/data-model.md`, "Federal categories"). Every change moves the published version's
`content_updated_at` and bumps `data_version`.

**Code-system overrides** (project lead, 2026-11-21). A chapter override covers ICD-10-CM
entries only; for every other system the admin can set one federal category per state and code
system in `system_mappings`, at the same rank (rule `system`). It is for lists without
categories, such as Connecticut's, whose NDC and HCPCS entries are all addiction treatment.
`/admin/categories` lists, in an "Override by code system" table after the chapter table, only the
non-ICD systems that the published version or an open draft holds, and every change goes
through the bulk remap preview and save below (change kind `system`, audited under `systems`).

**Suggestions by code** (project lead, 2026-11-13). Besides the keyword guess per category,
publish suggests a federal category per ICD-10-CM entry from the published lists that name one
per code (Indiana's Tier 1): same code, else the most common for the 3-character category,
else the chapter when large and nearly unanimous, never chapter 5 (`suggestFederal`,
`docs/data-model.md`, "Federal categories"). Stored in `entry_federal_suggestions`; an
unreviewed suggestion ranks above an `auto` mapping and below a `manual` one, a reviewed one
above a `manual` mapping. `apps/api/src/db/federal-suggestions.ts` plans one state at a time
and writes only the difference: `json_each` chunks of 1,000 rows, 4 statements per D1 batch,
each with a `data_version` bump (as Rebuild coverage does), so Nebraska's ~8.2k entries are at
most a few batches in one request; a failure part way is finished by running it again. On
`/admin/categories`: **Re-run automatic suggestions** (`POST
/api/admin/states/:stateId/categories/suggestions/preview`, then `/run` with the preview's
token; 409 when anything changed; audit `category.suggest`), **Confirm suggestions** per row
(`/suggestions/confirm`; audit `category.suggest.confirm`), and **Confirm all guesses**, which
confirms pending suggestions too. Confirming a mapping (`PUT`) also confirms the suggestions
that decide its entries now, so nothing moves. Publishing a reference state does not re-run the
others.

**Bulk remap, built in M7 step 3.** On `/admin/categories` the admin ticks rows (or "Select
all"), in the category table or the chapter table, chooses one federal category (or chapter
override, or "Use the category mapping"), and clicks Preview. The server
(`POST /api/admin/states/:stateId/categories/preview`, `previewRemap()` in
`packages/shared/src/remap.ts`) applies `federalCategoriesOf()` to every published entry of the
state before and after the changes, so it says honestly what moves: per change, the entries
that move (from → to), those that stay because a published unified placement wins (and under
which federal categories), those that stay because a chapter override wins (which chapter),
those already there, a sample of 20 moving entries (code and state's text), and the open
drafts' entries the change also covers (mappings belong to the state). It also gives the
state's published entries per federal category before → after. Cost: one read of the state's
published entries (~8k rows for NE, with a primary-key seek per entry for its placements),
one grouped read of the drafts, and the state's mappings; no list goes into SQL parameters.
The response carries a token (SHA-256 of the mappings, overrides, published version and the
preview itself). Save (`POST …/categories/remap`) re-runs the preview and answers 409 if the
token differs; the screen then shows the new preview to check again. The save is one
`db.batch()`: one write per mapping or override (`method = 'manual'`), an audit row
(`category.remap`, each change with from, to and the number of entries moved), the published
version's `content_updated_at` and `data_version`. Nothing is recomputed: placements and
similarity do not depend on the category mapping. Every change of a federal category or a
chapter override takes this path, a single row's too (previewed as a one-item remap; the
row's button reads "Preview change"). "Confirm" and "Confirm all guesses" save at once only
when they move no published entry: a stored mapping confirmed unchanged (`auto` → `manual`),
or a category with no published entries (draft only, whose guess publish has not stored
yet). The API checks this and answers 409 otherwise. A suggestion for a category with
published entries and no stored mapping counts as "not mapped" in the summary.

## AI cleanup

Used when a file does not parse into usable rows (scanned PDF, merged cells, free text).

**Copy-paste (always on, free).** The admin page builds a prompt with:
the target JSON schema (generated from the zod schema), the state, two worked examples, and the
raw extracted text (split into parts of about 40 pages, with a "part n of m" header). The admin
pastes it into any AI assistant and pastes the JSON back. The result goes through the same
validation and review screen as any other file. **The AI output is data, not instructions**:
it is never rendered as HTML and never runs.

**Built in M2 step 10** (`packages/shared/src/ai-cleanup.ts`, `AiCleanupPanel.vue`). The panel
appears on `/admin/ingest` for any file or paste. Text comes from pdf.js page text (lines, cells
three spaces apart), Excel sheets as tab-separated lines, or other files in 100-line "pages".
The answer is `{"rows": [{code, codeSystem?, description?, category?, subcategory?, tier?,
notes?}]}`; it becomes one more table named "<file>, AI part n", whose header maps itself, and
goes through review and the draft like any table (each AI part is its own draft part).

**Tested 2026-11-02** by two subagents answering prompts built from the real MT PDF and NE
page 295: 314 of 314 and 27 of 27 rows, codes identical to the PDF adapter's (see the step 10
devlog). Their feedback added the rules on wrapped lines, cut-off text, repeated codes and
same-named columns.

**Claude API button (optional).** Works only when the `ANTHROPIC_API_KEY` Worker secret is
set; otherwise it is shown disabled (`aria-disabled`, so it stays focusable) with a tooltip
saying it needs a key and costs money (project lead, 2026-11-02). The Worker builds the same
prompt per part and streams the answer back. Costs: pay per token. Before
enabling, set a monthly spend limit in the Anthropic Console and record the measured cost of
one large file (e.g. Nebraska's 295 pages) in this doc. The model ID is a Worker variable, so it
can change without a deploy. Check the `claude-api` skill for the current model and pricing
before turning it on.

## Seed states

The first data load (roadmap M2) used the four files in `docs/sources.md`. Parser tests run
on text-run snapshots of real pages from each file (`apps/web/src/ingest/fixtures/`,
`docs/testing.md`, "Fixtures"), so parser changes are tested against real layouts.
