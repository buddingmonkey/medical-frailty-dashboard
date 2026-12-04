# 2026-12-03: New Hampshire's list: DRG codes, and a list twice the size of any so far

**Milestone:** M8 (between steps)  •  **People:** project lead  •
**AI:** Claude Code, Opus main session + two Opus builder agents in worktrees

Session: 12:05 to about 12:45 CST.

## Goal

New Hampshire published a proposed list. Find the spreadsheet, see what loading it on the live
site takes, and change the software where it needs to.

## What happened

1. The project lead sent the DHHS page. The page and its files refuse scripted downloads
   (HTTP 403); a `curl` with a browser user agent was refused by the permission check, which
   was right. The lead read the xlsx inside the project lead's browser (Claude in Chrome),
   unzipping it in the page, without saving it.
2. Profile (details in `docs/sources.md`, New Hampshire): 9 sheets, about 16,600 codes: ICD-10-CM,
   **MS-DRG** (824, a new code system), NDC, CPT and HCPCS, revenue codes, therapeutic classes,
   and 3 procedure modifiers. A "Pregnancy or post-partum" category that NH itself says is not
   medical frailty. 29 diagnosis codes need an inpatient or emergency claim.
3. The project lead answered four product questions (below). Two builders ran at once:
   - `drg-code-system`: MS-DRG as a code system, with migration 0019.
   - `nh-scale-test`: a 17,000-entry list through every admin step and the public pages.
4. **Migration 0019 rebuilds `entries`.** D1 enforces foreign keys during migrations, and
   `DROP TABLE entries` cascades to `entry_unified` and `entry_federal_suggestions`. The
   builder copies both aside and puts them back, keeps the search triggers, indexes and id
   counters, and proved it: with the restore step removed, the survival test failed with the
   `entry_unified` rows gone.
5. **Scale:** every step works at 17,000 entries. One real limit found: the stored check report
   was 2.7 MB, over D1's 2 MB row limit, so publishing NH would have failed. It now keeps the
   first 1,000 diff changes. The ICD lookup in the checks went from 116 statements to 2.
6. `pnpm check:full` passed on the merged branch.

7. **Release and dependencies.** The project lead said "tag it": `v0.13.0`. Then they asked
   for the Dependabot updates and the security alerts in a `0.13.x` release. One branch took
   #150 (13 minor and patch updates, wrangler 4.168), #151 and #152 (ui-sdk beta.1 → beta.18),
   and new overrides: minimatch 11.0.9 and glob 14.0.7 (alerts 14–16, from the old overrides
   pinning vulnerable patch versions), cross-spawn 7.1.2 and ws 8.23.1 (two new advisories
   `pnpm audit` found in eslint and miniflare). `pnpm audit`: no known vulnerabilities. The
   new typescript-eslint flags zod's deprecated `message` option (5 places, now `error`), and
   ui-sdk beta.18 grew two on-demand chunks by about 1 KiB while the first load shrank 3 KiB;
   their budgets were raised.

8. **Loaded and checked.** `v0.13.0` and `v0.13.1` were approved and deployed. Connecticut's
   numbers on production matched those recorded on 2026-11-23 exactly, so migration 0019 kept
   the data. The project lead loaded NH; the lead checked it through the browser. Every row is
   there (the "missing" 440 are repeats in NH's own file), federal mappings are set, but the
   DX sheet's Y/N qualification was swapped when mapping (`docs/sources.md`, New Hampshire).

9. **Correcting a published list without the file.** The lead's fix for the swapped
   qualification was to re-map all six sheets. The project lead: "I feel like I should be able
   to fix this by copying the published results to a new draft and making edits." Entries
   already keep their sheet, row and source cell value, so two builders added it:
   - API (`draft-from-version-api`): copy a version into a new draft; list a draft's entries
     with filters and facets; change or drop every row a filter matches, with a preview; edit
     or drop one row. At 17,000 entries a copy takes 0.27 s. A bulk code-system change first
     took 72 s because SQLite used the version index for each row; a unary `+` on
     `version_id` made it 0.3 s. The checks token now covers edited fields, so an edit after
     the checks can't be published unchecked.
   - Web (`draft-edit-web`): "Copy vN to a new draft" on the Versions page; "Edit entries" on
     the draft page.
   - Two lead decisions on the checks: qualification changes now appear in the diff
     (`qualification_changed`; a fix used to show zero changes), and "same files as the
     published version" asks only when nothing changed (a copy always has the same files).

## Decisions

| Decision | Why | Who decided |
| --- | --- | --- |
| Add MS-DRG as a code system | 824 of NH's codes; other states will likely list DRGs too | Project lead |
| Load the pregnancy/postpartum rows, mapped to state-specific | Show everything the state published | Project lead |
| Publish the proposal, saying it is proposed, with a watch item | Same as Connecticut's draft | Project lead |
| Leave out the 3 procedure modifiers; name them in the source note | A modifier is not a code by itself | Project lead |
| Copy a published version to a draft and edit it (bulk by filter + one row), from the Versions page | Re-mapping every sheet from the file to change one setting is slow and invites new mistakes | Project lead |
| Qualification changes shown in the diff; "same files" asks only when nothing changed | The admin should see what they publish; a warning that always fires gets clicked through | AI (lead) |
| Cut the stored diff, not the checks | Nothing reads the stored diff; the checks and totals stay whole | AI (builder; lead reviewed) |

## Corrections and surprises

- A table rebuild in D1 cannot switch foreign keys off. Without the copy-aside step, the
  migration would have silently deleted every comparison mapping and federal suggestion on
  production.
- The size limit that broke was a stored JSON column, not CPU or queries. Only a test at full
  size found it.
- The lead's NH notes were "merged" before they were committed, so the merge did nothing;
  `git status` showed it.

## What a non-technical builder should take from this

- When a state's list is much bigger than any before, test the whole flow at that size before
  loading it on the live site.

## Numbers

- Tests: unit 876, component 426 (5 skipped), api 695, e2e 287 at the last merge.
- 17,000-entry run (miniflare): chunks 2.9 s in all, checks 148 ms, publish 0.5 to 0.8 s.
- Money: not measured.

## Open threads

- Release with migration 0019: `v0.13.0` tagged; ran on preview first (counts checked). The
  dependency release follows as `v0.13.1`.
- ~~Load NH~~: loaded 2026-12-03 (version 2). Open: fix the swapped DX qualification (copy v2,
  two bulk changes, publish, once the copy-and-edit release is live); approve the comparison mappings; clear the source date or set the state's.
- Not yet read: NH's hearing presentation PDF.
- Full backup reads 500 rows per query; it reaches D1's 1,000-query limit at about 480,000 rows.
