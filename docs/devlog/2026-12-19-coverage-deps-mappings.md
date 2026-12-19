# 2026-12-19: Coverage after large publishes, Dependabot, and mapping proposals

**Milestone:** M8 (between steps)  •  **People:** project lead  •
**AI:** Claude Code, Opus main session + three Opus builder agents in worktrees

Session: about 12:35 to 13:45 CST.

## Goal

After `v0.15.2` deployed: "Let's fix it all", then "Also fix the mergebot PRs". That meant the
coverage update failing after large publishes, the mappings for the loaded lists, the two
ingest leftovers, and the open Dependabot PRs.

## What happened

1. **Leftovers** (one builder): a workbook's title text is now per sheet, so the state-name check
   reads only the sent sheet's title; the AI cleanup prompt uses a paste's part name. PR #167.
2. **Coverage.** Workers Logs (queried through the observability API with the repo's own
   Cloudflare token) showed the cause: `D1 DB is overloaded. Too many resources consumed within a
   10 second window.` It hit three publishes (GA, UT and NE; NE's warning went unnoticed), and
   the draft page's own reads in the same second. One builder made the publish and rollback
   answers say when coverage is pending because the database was busy; the page then waits and
   runs the paced rebuild for that state with backoff, and busy reads retry 3 times. Drizzle wraps
   D1's error, so the classifier now reads the error's `cause` too.
3. **Dependabot** (one builder): #158, #160, #161 and #162 on one branch. `@ui-sdk/vue` beta.24
   needs core beta.24, which is why #161 failed alone. The lead's full check then failed on two
   things the builder could not see: the bundle budget (ui-sdk chunks and the ingest chunk grew)
   and the e2e browser (new Playwright needs its browser installed). Budgets raised with notes;
   PR #168 merged; #160–#162 closed as landed.
4. **Mappings.** A survey of all 16 published states showed almost no comparison mapping
   approved, old states included. The project lead chose "I propose, you approve": 247
   proposals saved unapproved from each category's own CCSR suggestion, with Utah's two tiers of a
   topic mapped alike and Minnesota's utilization codes left as the state's own (project lead).
   The review notes are kept with the deployment's data, outside the repo (project lead: the repo
   holds code only; the data is proprietary to the deployment).

## Decisions

| Decision | Why | Who decided |
| --- | --- | --- |
| The lead proposes mappings, the project lead approves | Approval shows publicly as "Reviewed by" that admin | Project lead |
| Utah's Tier 1 and Tier 2 categories of a topic map alike | The tier already shows on each code | Project lead |
| Minnesota "Tier 2 utilization codes": state's own category, no comparison category | Supporting-only service codes qualify no one by themselves | Project lead |
| Raise the ui-sdk and ingest bundle budgets | Growth from the updates only; precedent in the budget file (2026-12-03) | Lead (AI) |

## Corrections and surprises

- Nebraska's publish had failed its coverage update too; nobody saw the warning because the
  script that published read only the version list. The second rebuild covered it.
- A builder's `pnpm check` cannot catch budget or e2e problems; the lead's `check:full` did.

## What a non-technical builder should take from this

1. When the same odd failure happens twice, read the server's logs before guessing. Here the log
   named the cause in one line.

## Numbers

- 3 builders. Tests: about 30 new. PRs #167, #168 merged; this branch pending. Cost: not measured.

## Open threads

- The project lead approves the mapping proposals and confirms federal categories.
- Unified-mapping saves still give only the warning when the database is busy.
- Release tag for #167 and the coverage fix waits for the project lead.
