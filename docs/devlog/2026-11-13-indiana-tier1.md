# 2026-11-13: Indiana's Tier 1 list, from a web page

**Milestone:** M8 (alongside launch work)  •  **People:** project lead, an advocate (sent the
link)  •  **AI:** Claude Code, Opus main session, no agents

Start 16:49 CST, end 20:45 CST (`date`; includes a wait for the project lead).

## Goal
An advocate sent Indiana's new medical frailty page. Find out whether the admin screens can
ingest it or whether it needs the AI cleanup flow, and load the Tier 1 codes to see how they look.

## What happened
1. The page (FSSA, HIP work requirements) has three tiers. Only Tier 1 has codes, as HTML
   tables, one per ICD-10 chapter. Tier 2 is a diagnosis **plus** utilization evidence, and the
   state publishes no utilization codes. Tier 3 is clinical review.
2. A short script turned the tables into a CSV with 4 columns. The
   upload does not take HTML.
3. The AI first printed the page to PDF, to use as the stored evidence file. The project lead
   asked why PDF rather than CSV, since PDF is more error-prone. The AI switched to the CSV.
4. Claude in Chrome could not reach `localhost` (the browser runs on another machine). The AI
   drove the local admin screens with one-shot Playwright scripts instead. An attempt at a
   local "eval anything" server for the browser was blocked by the permission classifier, and
   that was the right call.
5. Read and map, review, draft and publish ran locally with no code changes: the review
   questions answered in two bulk actions, every row ready, all checks passed.
6. The project lead approved reading the state's own federal category column. A builder added
   the `stateFederal` column role, `entries.state_federal_categories` (migration 0016), and
   rule 1 "Stated by the state".
7. The project lead asked to use Indiana's list to sort other states' unclassified codes by
   code. A second builder added per-code suggestions (migration 0017,
   `entry_federal_suggestions`). They match the exact code, then the 3-character category,
   then the chapter. The chapter step runs only where at least 90% of Indiana's codes (at least
   20) share one category, and never for F codes. The builder also added an admin "Re-run
   automatic suggestions" button with a preview. It ranked a *reviewed* suggestion above a
   manual category mapping. Otherwise "Confirm all guesses" would turn auto mappings into
   manual ones and hide the suggestions just confirmed. The lead agreed.
8. A local trial found a bug: re-uploading Indiana with the federal column mapped made the
   "categories missing" check list every category. The check's label included the
   federal category. The lead fixed it, test first.

## Decisions
| Decision | Why | Who decided |
| --- | --- | --- |
| Store the CSV made from the page's tables, not a PDF print | The table-to-CSV step needs no guessing. A PDF needs its layout rebuilt | Project lead |

## Corrections and surprises
- Undotted ICD codes (`C9021`) are also valid HCPCS shapes, so review asks which system each
  one is. The bulk "Code system for the rows shown" control answered them in one step.
- The AI's first choice (PDF as evidence) was the more error-prone path. The project lead
  caught it.

## What a non-technical builder should take from this
- When a state posts its list as a web page table, save it as a CSV and upload that. You do
  not need the AI helper.
- Before you publish, compare the counts the state prints with the counts in its tables.

## Numbers
- Per-state counts from this session are in the deployment's private notes.
- AI cost: not measured. Hosting cost: none added.

## Open threads
- Tech lesson: in a one-table drizzle query, `${entries.id}` placed directly in a selected
  field is written without its table name. Inside a subquery that joins `states`, it matched
  the wrong `id`. Nest the fragment.
