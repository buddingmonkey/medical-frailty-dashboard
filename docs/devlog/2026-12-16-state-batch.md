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
   to a draft and edit it) deployed; the project lead fixed New Hampshire's swapped DX
   qualification with two bulk changes and published version 3. Checked in the browser: 29
   needs another code, 16,126 enough by itself, as expected.
2. **Downloads.** 11 states to load: GA and MT updated; ME, MA, MI, MN, NV, NC, OH, UT, WA new.
   CT, IN, LA, NE and NH had no change. Nine came down with plain `curl`; Maine and Michigan
   answer HTTP 403 to scripts and were saved through the project lead's browser. North
   Carolina's Google Sheets link turned out to be the same bytes as a file NC DHHS hosts, so the
   source cites DHHS. Files are kept outside the repo.
3. **Profiles.** Four agents ran each file through the site's own reader under Vitest and
   compared the result with the document (`docs/sources.md`, one section per state). The
   verdict: the three workbooks (MN, WA, NC) and Ohio's PDF read correctly; Michigan nearly;
   Massachusetts not at all (no header row); Georgia, Montana, Nevada, Utah and Maine came out
   scrambled, each a different way.
4. **Project lead decisions** (four questions): fix the PDF reader and use AI cleanup for what
   is left; add SNOMED CT, ICD-10-PCS, place of service, type of bill, LOINC and FDB MedID;
   Minnesota's codes on both tiers show as enough by itself; lookbacks and Utah's same-claim
   pairing go in source notes only.
5. **Builders** (four at once, then one more):
   - `new-code-systems`: five systems (ICD-10-PCS already existed) and migration 0020, a copy
     of 0019's rebuild with the longer lists; the column words states use; CPT in a row labelled
     "HCPCS" reads as CPT; a cell holding code and description is split.
   - `federal-words-dedupe`: Washington's abbreviations, Ohio's statute clause letters, Nevada's
     and Montana's spellings; on publish, a code that is standalone in one row and something
     else in another (same category) keeps only the standalone row.
   - `pdf-reader-1`: lists with no header (MA), repeated page footers (MI), section headings as
     columns (UT).
   - `pdf-reader-2`: a centered wrap mode, headers over several lines, a header that swallowed
     the first row, one text run spanning two header cells, codes wrapped inside their cell.
   - `state-sources-docs`: nine new `docs/sources.md` sections, the GA and MT updates, and
     legal-review items (Michigan's reprinted AMA CPT text, Maine's pregnancy codes; the lead
     added SNOMED CT text).
6. `pnpm check:full` passed on the merged branch.

## Reader, whole files, before and after

| File | Before | After |
| --- | --- | --- |
| MA | "no table header" | 6,571 rows, 0 unreadable |
| MI | 142 footer rows (2.5%, blocks publishing) | 5,612, 0 |
| UT | 490 unreadable, no sections | 22,216 rows, 77 (new code systems clear 70) |
| GA-A | 67 wrapped codes split in two | 1,687, all joined |
| GA-B | 10 tables | 1 table, 4,491 rows |
| MT | 502 rows for 314 | 314, 0 |
| NV | 412 unreadable, no category column | 71 (short NDCs and DRGs) |
| ME | 1,061 unreadable | 5 |

## Decisions

- The six code systems, MN overlap, and source-notes-only lookbacks (project lead, above).
- Standalone wins only when one row is standalone; `needs_support` + `supporting_only` keep both
  rows, so no qualification is invented. The dropped row's tier and locator are not kept.
- Minnesota's 3-digit revenue codes (`065`, meaning 065X) are still padded to `0065`: existing
  stored rows use that form, so changing the reading needs a data migration. Admin fixes MN's 8
  by hand for now.

## Corrections and surprises

- The project lead's notes said Georgia and North Carolina had removed "significant impairment"
  language. Neither Georgia list, old or new, has the phrase; North Carolina's ADL category still
  says "significantly impairs". Washington's file says updated 12/14, not 12/06; Minnesota's
  11/23, not 11/30.
- The first profile of Maine counted 551 CPT rows; the fixed reader found 622, and the PDF agrees.
- Georgia's wrapped codes were the dangerous case: both halves of `C50.01` + `1` are real codes,
  so review would have passed them silently.
- The lead launched one agent with a placeholder instead of its brief and had to stop it.

## What a non-technical builder should take from this

- Run a new state's file through the site's own reader before planning; a PDF that looks clean
  can come out scrambled.

## Numbers

- Tests: unit 950, component 452, api 716, scripts 100, e2e 287 at the merge.
- Utah's 514 pages: extraction about 1.3 s in Node, rebuild 174 ms.

## Open threads

- Release with migration 0020 (`v0.15.0`), then load the 11 states (`docs/sources.md`).
- Legal review items 14–16.
- Revenue `065` → 065X data migration, if wanted.
- Watch items: Nevada's draft, Massachusetts' comment period (to 2027-01-15), NC Tier 2 "not
  fully finalized", Montana's court-ruling appendices.

## Later the same day: revenue families, a loading guide, and helpers

- `v0.15.0` tagged; waiting for the project lead's approval.
- **Revenue families** (`revenue-families`, migration 0021): a 3-digit revenue code with a
  leading zero (`065`, Minnesota) or a written family (`065X`) is the family 0650–0659, stored as
  a prefix and shown as `065X`. The migration updates stored rows in place. **Louisiana is left
  out:** its `054`, `055`, `064`, `065`, `066` are MS-DRGs stored as revenue codes; converting
  them would have turned dead codes into false matches. The legacy form stays valid in restore,
  copy, edits and publish (each path tested). The admin switches them to MS-DRG by hand.
- **Loading guide** (`docs/load-batch-2026-12.md`): every state, easiest first, every hand fix
  as clicks and expected counts, measured with the current reader on the real files.
- **Project lead decisions:** Nevada's 0/1/2 read Louisiana's way, marked inferred; North
  Carolina's 28 CPT codes with modifiers dropped; Nevada's asterisked pregnancy codes kept under
  serious or complex medical condition; build the helpers below.
- **Helpers** (`load-helpers`): pad short NDCs to 11 digits; a dotted code in a HCPCS or CPT row
  reads as ICD-10-CM (fixes 214 Nevada rows, not the 38 first counted); " / " between federal
  categories, and a button to use the category as the state's federal category (North
  Carolina); bulk tier change in the draft editor (Utah); wider code-and-description split
  (Minnesota).
- **Surprise:** the e2e check for the admin Guide page waits until no text starts with
  "Loading". A new guide line began "Loading the December 2026 batch…" and failed it.
