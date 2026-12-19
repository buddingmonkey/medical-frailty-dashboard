# 2026-12-19: A data fix, and the four reader gaps from the batch load

**Milestone:** M8 (between steps)  •  **People:** project lead  •
**AI:** Claude Code, Opus main session + three Opus builder agents in worktrees

Session: about 11:45 to 12:30 CST.

## Goal

"Can you fix [a state's list]? Can you fix the reader gaps?" The gaps are the four found while loading
the batch the same morning (`2026-12-19-batch-loaded.md`).

## What happened

1. **A data fix on production.** Rows stored under the wrong code system were switched in a
   copied draft (the diff showed only those rows) and published. The details are in the
   deployment's private notes.
2. **Three builders in parallel**, one gap each (bulk drop and part name together):
   - `named-states`: a false "The file names AK" came from the line "An American Indian or
     Alaska Native" on the workbook's Background sheet, which is never sent. The check now skips
     "Alaska Native(s)" and reads only the table being sent.
   - `pdf-short-header`: one page of a seed state's PDF. The brief said the header had a cell fewer; the
     builder found it has all four, with nothing printed under "Condition title", and ten codes
     at the right edge of the code cell that the reader took for a column. Fixed generally in
     `columnLayout`; the other pages read line for line as before, and the page now matches the
     lines pasted by hand.
   - `review-bulk-drop`: "Drop the N rows shown" in the review, across all pages; an optional
     "Part name" for a pasted table.
3. The lead merged the three branches, ran `pnpm check:full`, and opened one PR.

## Decisions

| Decision | Why | Who decided |
| --- | --- | --- |
| No confirmation for the bulk drop | Single drops have none, and a drop can be restored | Builder, following the existing pattern |

## Corrections and surprises

- The lead's diagnosis of the misread page was wrong in its detail; the builder measured the
  text positions before changing anything, and the general fix needed a second condition to
  keep another seed PDF's centred headers working.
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
- Coverage did not update on two large publishes; not yet investigated.
