# 2026-12-19: Louisiana's drug numbers, and the four reader gaps from the batch load

**Milestone:** M8 (between steps)  •  **People:** project lead  •
**AI:** Claude Code, Opus main session + three Opus builder agents in worktrees

Session: about 11:45 to 12:30 CST.

## Goal

"Can you fix Louisiana? Can you fix the reader gaps?" The gaps are the four found while loading
the batch the same morning (`2026-12-19-batch-loaded.md`).

## What happened

1. **Louisiana (data, on production).** The 10 Pharmacy rows with 4-digit numbers and drug names
   were stored as revenue codes. Nevada's list, made from Louisiana's template, labels five of
   the same numbers "FDB MedID" with the same drug names. All 10 were switched in a copied draft
   (the diff showed only those 10) and published as version 3.
2. **Three builders in parallel**, one gap each (bulk drop and part name together):
   - `named-states`: Minnesota's "The file names AK" came from the line "An American Indian or
     Alaska Native" on the workbook's Background sheet, which is never sent. The check now skips
     "Alaska Native(s)" and reads only the table being sent.
   - `pdf-short-header`: Nebraska page 321. The brief said the header had a cell fewer; the
     builder found it has all four, with nothing printed under "Condition title", and ten codes
     at the right edge of the code cell that the reader took for a column. Fixed generally in
     `columnLayout`; pages 2–320 read line for line as before, and page 321 now matches the 27
     lines pasted by hand.
   - `review-bulk-drop`: "Drop the N rows shown" in the review, across all pages; an optional
     "Part name" for a pasted table.
3. The lead merged the three branches, ran `pnpm check:full`, and opened one PR.

## Decisions

| Decision | Why | Who decided |
| --- | --- | --- |
| Louisiana's 10 drug numbers are FDB MedID | Nevada labels five of them so; the other five are the same kind of row | Lead (AI), on the project lead's request to fix them; the inference is noted in `docs/sources.md` |
| No confirmation for the bulk drop | Single drops have none, and a drop can be restored | Builder, following the existing pattern |

## Corrections and surprises

- The lead's diagnosis of Nebraska page 321 was wrong in its detail; the builder measured the
  text positions before changing anything, and the general fix needed a second condition to
  keep Louisiana's centred headers working.
- Two pastes left unnamed overwrite each other in a draft (rows are replaced by source file and
  part name). The guide now says to give each paste its own name.

## What a non-technical builder should take from this

1. Write down each manual workaround while you do it. The four fixes came straight from the
   notes taken during the load.

## Numbers

- 3 builders, about 8 minutes each, in parallel. Tests added: about 10. Cost: not measured.

## Open threads

- `v0.15.2` was tagged at the project lead's word ("Deploy!"); the production job waits for the
  environment approval.
- A fourth builder then fixed the two leftovers (a workbook's title text per sheet; the AI
  cleanup prompt uses the part name), for the next release.
- Coverage did not update on two large publishes (GA, UT); not yet investigated.
