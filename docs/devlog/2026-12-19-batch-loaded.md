# 2026-12-19: Twelve state lists loaded on production through the admin screens

**Milestone:** M8 (between steps)  •  **People:** project lead  •
**AI:** Claude Code, Opus main session driving the project lead's signed-in Chrome, + one Opus
profiling agent (Nebraska)

Session: about 09:00 to 11:35 CST.

## Goal

After `v0.15.1` went live, load the batch profiled on 2026-12-16 on production, following
`docs/load-batch-2026-12.md` step by step in the browser ("Can you do that in chrome?"). Then
load Nebraska's new list, which the project lead reported that morning.

## What happened

1. **Louisiana first.** Coverage was rebuilt after the release. Louisiana had 30 MS-DRGs stored
   as revenue codes, not the 5 the guide expected; all 30 were switched in a copied draft and
   published as version 2.
2. **Source files.** All batch files were stored on Source files with title, URL and date. The
   browser extension can upload only from folders shared with the session, so the project lead
   added the downloads folder.
3. **The guide, state by state** (easiest first): Washington, Michigan, Ohio, Montana (v3), Maine,
   Georgia (v2, two files into one draft), Utah (two tables into one draft), North Carolina (two
   sheets), Minnesota (nine sheets). Each one: choose the state, upload, set the column roles and
   qualification, run the bulk review actions, make the hand fixes, send, read the checks,
   publish, then count the published version through the admin API.
4. **Hand fixes, as the guide listed them:** Maine's two unreadable CPT cells; Georgia's 11
   `C7A.0x` codes cut short by the print (fixed in the draft by description); Utah's 134
   "Cardiology 2" rows (bulk change to Tier 2, needs another code); North Carolina's PRTF rows,
   three HCPCS codes labelled CPT, two transplant ranges, and 29 drops; Minnesota's five
   transplant ranges, five Utilization fixes, `450` → CPT `00450`, and "inferred" on its non-ICD
   Tier 1 codes.
5. **Nebraska.** A profiling agent compared the December list with the published one: 690 codes
   added, 1 removed, tiers now defined. Page 321 (CPT/HCPCS) reads wrongly, so its rows were
   dropped and its 27 lines pasted as a table. The draft's diff matched the agent's numbers.
6. **Two questions to the project lead**, then Massachusetts, Nevada and Nebraska were published.
   Coverage was rebuilt again (120 state pairs) and five watch items were added (Nevada final,
   MassHealth comment period, NC Tier 2, Montana appendices, Maine's cut-off range).

## Decisions

| Decision | Why | Who decided |
| --- | --- | --- |
| Publish Massachusetts (preliminary) and Nevada (draft) | They are the states' current lists; the titles say so, and watch items track the final ones | Project lead |
| Nebraska's five "(only need 1 claim)" Tier 2 Z codes stay Tier 2, needs another code | The Tier column says 2; the note stays in the description; CMS says Z codes alone should not qualify | Project lead |
| Nebraska's stored file has no date | It prints only "December 2026"; the rule is no date without a full date | Lead (AI), by the existing rule |

## Corrections and surprises

- Louisiana had six times as many mislabelled DRGs as the guide said. The guide listed the ones
  Nevada's template shared; the rest turned up by reading descriptions.
- Minnesota's draft check said "The file names AK". The file is Minnesota's own. It needed MN
  typed to publish; the false match is recorded as a gap.
- Twice the automatic coverage update after publishing failed (Georgia, Utah); **Rebuild
  coverage** fixed it. Once the admin API answered 500 and the same call worked a moment later.
- Nebraska's review showed 115 rows needing a decision, not the 86 the agent predicted. All were
  routine and the totals came out exact, so the difference is in how the review groups them.
- North Carolina's 28 modifier codes and Nebraska's 17 page-321 rows had to be dropped one row at
  a time: the review has no bulk drop.

## What a non-technical builder should take from this

1. A written loading guide made a long manual job repeatable. Each state took a few minutes,
   and every count could be checked against the guide's numbers.
2. Count after every publish. The counts caught nothing wrong this time, but they are what made
   it safe to keep going without a person checking each state.

## Numbers

- Published: WA 6,172; MI 5,612; OH 1,896; MT 314; ME 4,456; GA 6,050; UT 22,196; NC 24,578;
  MN 7,806; MA 6,571; NV 4,123; NE 8,871; LA 140 changed rows. About 98,800 entries in all.
- Coverage: 95,853 placements, 120 state pairs.
- Time: about 2.5 hours. Cost: not measured.

## Open threads

- Steps 7 and 8 (comparison mappings, federal categories) for all twelve lists.
- Reader gaps: Nebraska page 321 (a header with one cell fewer), bulk drop in the review, a part
  name for pasted tables, the false "AK" match.
- Louisiana's 10 drug-name rows stored as revenue codes.
