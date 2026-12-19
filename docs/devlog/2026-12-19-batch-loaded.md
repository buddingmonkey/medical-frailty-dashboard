# 2026-12-19: A batch of state lists loaded on production through the admin screens

**Milestone:** M8 (between steps)  •  **People:** project lead  •
**AI:** Claude Code, Opus main session driving the project lead's signed-in Chrome, + one Opus
profiling agent

Session: about 09:00 to 11:35 CST.

Which lists were loaded, their counts and the per-state hand fixes are in the deployment's
private notes (project lead, 2026-12-19: the repo holds the code only). This entry keeps what the
load taught about the software.

## Goal

After `v0.15.1` went live, load the batch profiled on 2026-12-16 on production, following the
written loading guide step by step in the browser ("Can you do that in chrome?").

## What happened

1. **Coverage** was rebuilt after the release, then mislabelled codes in an existing list were
   switched in a copied draft and published.
2. **Source files.** All batch files were stored on Source files with title, URL and date. The
   browser extension can upload only from folders shared with the session, so the project lead
   added the downloads folder.
3. **The guide, state by state** (easiest first). Each one: choose the state, upload, set the
   column roles and qualification, run the bulk review actions, make the hand fixes, send, read
   the checks, publish, then count the published version through the admin API. Some lists
   went in as two files, two tables or several sheets into one draft.
4. **An updated list.** A profiling agent compared a state's new list with the published one.
   One PDF page read wrongly, so its rows were dropped and the page pasted as a table. The
   draft's diff matched the agent's numbers.
5. **Two questions to the project lead**, then the last lists were published. Coverage was
   rebuilt again and watch items were added for the lists that are drafts or preliminary.

## Decisions

| Decision | Why | Who decided |
| --- | --- | --- |
| Publish a state's preliminary or draft list | It is the state's current list; the title says so, and a watch item tracks the final one | Project lead |
| A stored file with only a month printed has no date | The rule is no date without a full date | Lead (AI), by the existing rule |

## Corrections and surprises

- One list had six times as many mislabelled codes as the guide said. The guide listed the ones
  another state's template shared; the rest turned up by reading descriptions.
- One draft check said "The file names AK" for a file that named no such state. It needed the
  right state typed to publish; the false match is recorded as a gap.
- Twice the automatic coverage update after publishing failed; **Rebuild coverage** fixed it.
  Once the admin API answered 500 and the same call worked a moment later.
- One review showed more rows needing a decision than the agent predicted. All were routine and
  the totals came out exact, so the difference is in how the review groups them.
- Modifier codes and the rows of a misread page had to be dropped one row at a time: the review
  has no bulk drop.

## What a non-technical builder should take from this

1. A written loading guide made a long manual job repeatable. Each state took a few minutes,
   and every count could be checked against the guide's numbers.
2. Count after every publish. The counts caught nothing wrong this time, but they are what made
   it safe to keep going without a person checking each state.

## Numbers

- Time: about 2.5 hours. Cost: not measured.

## Open threads

- Steps 7 and 8 (comparison mappings, federal categories) for the new lists.
- Reader gaps: a PDF page whose header has one cell fewer, bulk drop in the review, a part name
  for pasted tables, the false "AK" match.
