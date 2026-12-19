# 2026-12-16: Eleven state lists, six code systems, and a PDF reader for messy prints

**Milestone:** M8 (between steps)  •  **People:** project lead  •
**AI:** Claude Code, Opus main session + four Opus profiling agents + five Opus builder agents
in worktrees

Session: about 13:00 to 14:10 CST.

## Goal

The project lead sent links to 16 states' medical frailty lists. Download those that are new or
updated, prepare them for loading, and add whatever the admin screens lack.

## What happened

1. **Earlier the same day (carried over from 2026-12-03):** `v0.14.0` (copy a published version
   to a draft and edit it) deployed, and the project lead used it to fix the swapped
   qualification with two bulk changes.
2. **Downloads.** Eleven lists to load, new or updated. Most came down with plain `curl`; two
   sites answer HTTP 403 to scripts and were saved through the project lead's browser. Files
   are kept outside the repo.
3. **Profiles.** Four agents ran each file through the site's own reader under Vitest and
   compared the result with the document (notes in the deployment's private notes). The
   verdict: the workbooks and one PDF read correctly; one PDF nearly; one not at all (no header
   row); five PDFs came out scrambled, each a different way.
4. **Project lead decisions:** fix the PDF reader and use AI cleanup for what is left; add
   SNOMED CT, ICD-10-PCS, place of service, type of bill, LOINC and FDB MedID; lookbacks and
   same-claim pairings go in source notes only.
5. **Builders** (four at once, then one more):
   - `new-code-systems`: five systems (ICD-10-PCS already existed) and migration 0020, a copy
     of 0019's rebuild with the longer lists; the column words states use; CPT in a row labelled
     "HCPCS" reads as CPT; a cell holding code and description is split.
   - `federal-words-dedupe`: more ways states write the federal categories (abbreviations,
     statute clause letters, spellings); on publish, a code that is standalone in one row and something
     else in another (same category) keeps only the standalone row.
   - `pdf-reader-1`: lists with no header, repeated page footers, section headings as
     columns.
   - `pdf-reader-2`: a centered wrap mode, headers over several lines, a header that swallowed
     the first row, one text run spanning two header cells, codes wrapped inside their cell.
   - `state-sources-docs`: the per-state notes (now in the deployment's private notes) and
     legal-review items.
6. `pnpm check:full` passed on the merged branch.

## Reader, whole files, before and after

The per-file counts are in the deployment's private notes. In short: the file with no header
read in full; page footers that would have blocked publishing were gone; wrapped codes split in
two were joined; a file read as ten tables became one; hundreds of unreadable rows per file fell
to a handful (mostly short NDCs and DRGs, for the review).

## Decisions

- The six code systems and source-notes-only lookbacks (project lead, above).
- Standalone wins only when one row is standalone; `needs_support` + `supporting_only` keep both
  rows, so no qualification is invented. The dropped row's tier and locator are not kept.
- 3-digit revenue codes (`065`, meaning 065X) are still padded to `0065`: existing stored rows
  use that form, so changing the reading needs a data migration. Admin fixes them by hand for
  now.

## Corrections and surprises

- Notes taken by hand about the files (wording, dates) were wrong in several places; the files
  themselves settled each one.
- One profile undercounted a file's CPT rows; the fixed reader matched the PDF.
- Wrapped codes were the dangerous case: both halves of `C50.01` + `1` are real codes, so review
  would have passed them silently.
- The lead launched one agent with a placeholder instead of its brief and had to stop it.

## What a non-technical builder should take from this

- Run a new state's file through the site's own reader before planning; a PDF that looks clean
  can come out scrambled.

## Numbers

- Tests: unit 950, component 452, api 716, scripts 100, e2e 287 at the merge.
- A 514-page PDF: extraction about 1.3 s in Node, rebuild 174 ms.

## Open threads

- Release with migration 0020 (`v0.15.0`), then load the lists.
- Legal review items 14–16.
- Revenue `065` → 065X data migration, if wanted.

## Later the same day: revenue families, a loading guide, and helpers

- `v0.15.0` tagged; waiting for the project lead's approval.
- **Revenue families** (`revenue-families`, migration 0021): a 3-digit revenue code with a
  leading zero (`065`) or a written family (`065X`) is the family 0650–0659, stored as a prefix
  and shown as `065X`. The migration updates stored rows in place, except where 3-digit codes
  stored as revenue codes were really MS-DRGs: converting them would have turned dead codes into
  false matches. The legacy form stays valid in restore, copy, edits and publish (each path
  tested). The admin switches those to MS-DRG by hand.
- **Loading guide** (kept with the deployment's private notes): every hand fix as clicks and
  expected counts, measured with the current reader on the real files.
- **Helpers** (`load-helpers`): pad short NDCs to 11 digits; a dotted code in a HCPCS or CPT row
  reads as ICD-10-CM (the first count of affected rows was a sixth of the real one); " / "
  between federal categories, and a button to use the category as the state's federal category;
  bulk tier change in the draft editor; wider code-and-description split.
- **Surprise:** the e2e check for the admin Guide page waits until no text starts with
  "Loading". A new guide line began "Loading the December 2026 batch…" and failed it.
