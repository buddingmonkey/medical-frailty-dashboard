# Talk and blog notes

Working notes for a future blog post or conference talk: **how a non-technical organization
can build a useful public tool with an AI coding assistant, safely and for almost no money.**
Add to this file whenever a devlog entry has something worth telling.

## Working title options

- "From PDFs to policy comparison: building a public Medicaid tool with an AI pair"
- "No developers, no budget: what it actually takes to build a civic data site with AI"

## Audience

Non-profit and advocacy staff, state agency staff, small policy shops. Some technical
literacy, little or no coding.

## Story arc (draft)

1. **The problem.** H.R.1 work requirements; states publish medically frail code lists in
   incompatible formats (PDF printouts of spreadsheets, 295-page indexes). Nobody can
   compare them.
2. **The bet.** Could a non-developer build the comparison tool with an AI assistant, keep it
   secure, and run it for about $0?
3. **Planning before code.** The AI read real files first, asked questions, and wrote the
   plan into docs that future sessions read.
4. **Where humans and AI were each wrong** (the strongest section). See "Moments" below.
5. **Guardrails that let a non-developer stay safe:** private until launch, checks before
   publishing data, rollback, tests, CI-only production deploys.
6. **Real users decide when it's ready.** The usability gate.
7. **Numbers.** Time, money, size.
8. **The playbook.** How the audience can do this (`docs/playbook.md`).

## Moments (with devlog links)

| Date | Moment | Lesson | Devlog |
| --- | --- | --- | --- |
| 2026-11-01 | Profiling the real PDFs found code formats the spec never mentioned | Give the AI real data early | `devlog/2026-11-01-planning.md` |
| 2026-11-01 | A pasted explanation of Louisiana's "Code Designation" contradicted the data; the AI caught it | Verify claims against data, whoever made them | same |
| 2026-11-01 | The project lead's reading of a court ruling was only partly right; a research agent found the opinion, and the main session double-checked the agent | Ask for primary sources; check the checker | same |
| 2026-11-01 | Mid-stream requirements (stay private until launch; safe full-state replacement) folded into the design | You can steer while it works | same |
| 2026-11-01 | Lawyers keep the final word on legal wording; the design makes badges switchable without code changes | Build for decisions you know will change | same |
| 2026-11-01 | The 3-day package-age guard refused two brand-new releases on its first install, and strict lint flagged the AI's own deprecated config | Safety rules catch real things on day one; check versions online, not from memory | `devlog/2026-11-01-m0-step1-workspace.md` |
| 2026-11-01 | The project lead asked for a palette "based on" a real organization's site. The AI pulled the colours from that site's stylesheet, but found its fonts are licensed to that organization only and picked free look-alikes | "Use their branding" has a legal edge: colours are fine as inspiration, licensed fonts and logos are not | `devlog/2026-11-01-m0-step2-web.md` |
| 2026-11-01 | Two docs disagreed: "static files skip the Worker" and "the Worker adds security headers to every response" cannot both be true. Found while planning, before any code | Ask the AI to list what in the plan looks wrong before it builds; contradictions are cheap to fix on paper | `devlog/2026-11-01-m0-step3-api.md` |
| 2026-11-01 | The AI recommended lowering the runtime date to match a test tool, and the project lead agreed. During install the tool turned out to be deprecated; its renamed successor matched production exactly, so the approved change was undone | Approvals rest on facts; when a fact changes, say so and revisit, even after a yes | `devlog/2026-11-01-m0-step4-tests.md` |
| 2026-11-01 | All 37 auth tests passed, but a manual check of the running site showed static pages were missing their `noindex` header. Two new tests reproduced it before the fix | Green tests cover only what they test; poke the real thing too | `devlog/2026-11-01-m0-step5-auth.md` |
| 2026-11-01 | "We want AI to crawl the site to get the right info" became an architecture requirement: most AI crawlers do not run JavaScript, so the single-page app must also send real HTML. Caught before any public page was built | Say what you want the site to achieve, not just what it should show; goals can change how it is built | `devlog/2026-11-01-m0-step5-auth.md` |
| 2026-11-01 | The project lead offered an existing Cloudflare account. The AI looked first: it served another project, and the site may be given away later. A new account, plus a per-repo token so the other project's login stayed untouched | Check what an "already set up" account is tied to before reusing it | `devlog/2026-11-01-m0-step7-cloudflare.md` |
| 2026-11-01 | "Never deploy production by hand" moved from a rule in a doc into a script that refuses to do it | Turn important rules into code where it is cheap | same |
| 2026-11-01 | The builder agent's first run, a cheap "recite your rules" check, repeated a stale line from `CLAUDE.md` ("production deploys from `main`"). The rules file was right; the top-level doc had drifted | A dry run of a new agent tests the docs it reads as much as the agent | `devlog/2026-11-01-m0-step8-builder.md` |
| 2026-11-01 | After the ruleset went on, the AI tried to push straight to `main` on purpose. GitHub refused it. The devlog for that step had to go through a pull request like everything else | A rule you have not tried to break is a rule you only hope works | `devlog/2026-11-01-m0-step6-github.md` |
| 2026-11-01 | The plan said "export the database to R2 before each production deploy". Cloudflare's docs say export refuses any database with a full-text search table, which the site needs. Caught while planning; the backup became a point-in-time restore bookmark | Check each step against the platform's real limits before building; a backup you can't take is worse than none | `devlog/2026-11-01-m1-step1-schema.md` |
| 2026-11-01 | The AI's first test of its own safety check "passed", but the edit meant to break things had matched nothing. It noticed and redid the test | Before trusting a passing safety check, confirm you actually broke something | same |
| 2026-11-01 | Counting every code in the real files by shape found six patterns the docs had missed. One, Louisiana's drug class codes, looks exactly like an ICD-10 diagnosis category and would have been filed under the wrong code system | Have the AI measure the real data before it writes rules | `devlog/2026-11-01-m1-step2-codes.md` |
| 2026-11-01 | Ten steps in, the project lead switched from approving every step to "stop only at the end of a milestone" | Trust grows with a track record; move the checkpoint, keep a hard stop | same |
| 2026-11-01 | All 124 unit tests passed, then GitHub's code scanner failed the PR: three text patterns could freeze the server on a crafted upload or URL. Tests reproduced the slowdown before the fix | Automated security checks find what your own tests never thought to try | `devlog/2026-11-01-m1-step2-codes.md` |
| 2026-11-01 | The national code list is 107,173 rows; the free database plan writes 100,000 a day. Counting first turned a deploy-day surprise into a design choice: one write per row, and a loader that picks up where it stopped | Ask how big the data is and what the free plan allows before you load it | `devlog/2026-11-01-m1-step3-reference-data.md` |
| 2026-11-01 | This year CMS added the first diagnosis codes with a letter in the second place (`QA0`). The parser refused line 30,620 instead of skipping it, which exposed the same wrong assumption in the code that reads state lists | Make programs stop on the unexpected; silent skipping hides news | same |
| 2026-11-01 | The planning docs said the keyword `disab` means "blind or disabled". A test row for each real state category showed it would also catch Louisiana's "Temporary disabling", which is a different thing | Test rules against every real example, not the examples you had in mind | `devlog/2026-11-01-m1-step4-categories.md` |
| 2026-11-01 | The first admin write routes passed every test and were in a PR, but lacked the cross-site request check the security doc promised. Rereading that doc before the next step caught it before merge | Reread the security plan when you add the first feature of a new kind; tests only check what someone remembered to write | `devlog/2026-11-01-m2-step2-watch-dates.md` |
| 2026-11-01 | Every test passed, but a screenshot taken at 11 pm US Central time said the file was stored "Nov 2": the page showed the UTC date. Tests run at any hour never noticed | Look at the real screen, at a real time of day; dates hide bugs | `devlog/2026-11-01-m2-step3-source-upload.md` |
| 2026-11-01 | The plan said to install the Excel library from its maker's website, not the usual package store. The AI's own safety rules refused, and the step went ahead without Excel, with the choice left to the project lead | Guardrails that stop the AI turn into decisions for you; write down the options, keep the rest moving. (The project lead picked a smaller library from the usual store; it was in within the hour.) | `devlog/2026-11-01-m2-step4-parsers.md` |
| 2026-11-02 | The plan said a wrapped line belongs to the row above. Dumping every word's position in all five state PDFs showed that was true for one state; another mixed both directions in the same file. The parser now weighs each gap on its own | Measure the real files before trusting a rule written from one example | `devlog/2026-11-02-m2-step5-pdf.md` |
| 2026-11-02 | Every automated test passed, and the page showed nothing: the PDF library hijacked the background worker's messages. Only running the real app in a real browser showed it; a browser test now covers it | Green tests in a simulated browser are not a working feature; look at the real screen | same |
| 2026-11-02 | The review table passed every test. Loading Nebraska's real 8,000-row list showed 1,602 "diagnosis or supply code?" questions, and that answering them all at once would have mislabelled the real supply codes on the last page. The fix was to let the computer look each code up in the national lists it already had: 1,602 questions became 102 | Try new tools on the biggest real file; when a person would look something up, have the program do it | `devlog/2026-11-02-m2-step6-review.md` |
| 2026-11-02 | Every unit test passed. Then real files and parallel browser tests found three bugs in an hour: two clicks at once got the same draft number; a long list broke a database limit by one; and Nebraska's PDF, which holds two tables, would have lost the first when the second was sent | Unit tests check what you thought of; the real file and two people clicking at once check what you didn't | `devlog/2026-11-02-m2-step7-drafts.md` |
| 2026-11-02 | The test "publishing Montana never changes Nebraska" passed before publishing was even written. Only after the AI deliberately broke the finished code (one missing state filter) did it fail, and prove it could catch the bug it exists for | A safety test you have never seen fail is a guess | `devlog/2026-11-02-m2-step8-publish.md` |
| 2026-11-02 | To test the AI prompt without paying for the API, the project lead suggested handing it to two AI helpers as if they were any chat assistant. Their answers matched the site's own PDF reader code for code (314 of 314, 27 of 27), and both pointed at the same flaw: an example in the prompt broke one of its own rules | Test instructions on a fresh reader; ask it what was unclear, not just for the answer | `devlog/2026-11-02-m2-step10-ai-cleanup.md` |
| 2026-11-02 | The milestone check: load four states' real lists through the admin screens, then load Nebraska's file as Montana on purpose. The site asked for "MT" to be typed twice ("the file names NE"; "44% of codes gone") and would not publish with anything else | Make the dangerous mistake on purpose in a rehearsal, and watch the guard rail hold | `devlog/2026-11-02-m2-step11-seed-run.md` |
| 2026-11-02 | On preview, the AI drove the project lead's own signed-in browser to repeat the check, then measured what a load costs the database: 4.3 rows written per code. One day of this testing would have used the whole free daily allowance | Measure the cost of a real run before you depend on a free tier | `devlog/2026-11-02-m2-step11-seed-run.md` |
| 2026-11-02 | The AI reworded one sentence, and the test still saw the old one, twice. The local server had kept a cached copy of the page, and the cache never noticed the server's own code had changed. The live site had the same gap: for five minutes after each update it could have served the old page | A cache needs to know about everything that shapes the page, code included; a stale-looking test is a clue, not bad luck | `devlog/2026-11-02-m3-step4-seo.md` |
| 2026-11-02 | The AI broke a rule on purpose to prove a test could catch it, and nothing failed. The rule was dead code: the data it guarded against could never reach it. Deleting it made the code simpler, and breaking the real guard failed the test | When breaking something changes nothing, ask whether the thing does anything | `devlog/2026-11-02-m4-step1-compare-api.md` |
| 2026-11-02 | The real lists had only ever been loaded on the test site. Copying them to the live site, the first dry run failed: one row's check report was 717 KB, seven times what one database statement can hold. The copy tool now writes it in pieces, and it prints only counts, because the export command prints a download link that anyone could use for an hour | Rehearse a data move on a throwaway copy, and check what the tools print, not only what they do | `devlog/2026-11-02-preview-copy.md` |
| 2026-11-02 | The first test sample of 480 real codes looked fine until the pages were opened: almost every code was an infection from the start of the alphabet, and one state showed up in no category at all. Sampling across the whole code range, with codes the categories cover taken first, raised the placed codes from 118 to 368 | Look at what your test data actually shows, not just how much of it there is | `devlog/2026-11-02-preview-seed.md` |
| 2026-11-02 | The project lead asked for a banner on the test site, "if we can inject it at build". The AI suggested adding it when each page is served instead: both sites run the same build, and a site whose setting is missing or wrong shows the banner rather than hiding it | Pick the default that fails safe: if the switch breaks, show the warning | `devlog/2026-11-02-env-banner.md` |
| 2026-11-02 | A page passed every test on small fixtures, then took 3.4 seconds on the real cancer category. The database was scanning every code for every prefix length; reordering one join made it 0.04 s | Measure with the biggest real data before you call a page done | `devlog/2026-11-02-m5-step6-drilldown.md` |
| 2026-11-03 | While two builders wrote code, the project lead asked two more AI agents to review the site's text, as a state Medicaid employee would read it, and the contributor guide, as someone who has never used a terminal would. The text review found that "covers" and "qualifies" read like eligibility decisions. Both reviews became steps of the same milestone | Ask a reviewer to read as one specific reader; "is this clear?" finds less than "could a Medicaid analyst misread this?" | `devlog/2026-11-03-m6-code-search.md` |
| 2026-11-03 | The builder that reworded the site could not run the browser tests, because another builder was using their ports. At the merge, 11 failed. All 11 were old wording in the tests, not broken pages, and the browser's own page snapshot showed the new names | A green run that skipped a test layer is not green; the person who merges runs everything once | same |
| 2026-11-03 | The project lead noticed the home map "bouncing" on hover. The cause was a chain: each state's summary had a different height, the page grew and shrank, the browser moved the scroll, and the mouse landed on another state. The new test fails without the fix, in all 4 cases | Describe what you see, even when it sounds odd; "bounces at the frame rate" pointed straight at a feedback loop | same |
| 2026-11-03 | A builder that couldn't run its own browser test handed over a restore test that failed. The restore itself worked; the test looked for codes on a page that only shows counts. The reviewer read the page snapshot and pointed the test at the state's data download instead | When a test fails, first ask whether the test or the feature is wrong; a snapshot of the page answers it | `devlog/2026-11-03-m7-admin.md` |
| 2026-11-03 | The weekly backup worked in every test, but the builder checked the platform's limits anyway: a free-plan scheduled job gets 10 ms of CPU, and the backup needs up to 160 ms. On the free plan it would have failed every Sunday without a trace | Check the free tier's limits for scheduled jobs too, not only for web requests | same |
| 2026-11-03 | A new Windows CI job found three bugs nobody could see on Linux (`D:\D:\` paths, slash direction, slow runners) | Test on the platforms your contributors use | `devlog/2026-11-03-m8-hardening.md` |
| 2026-11-03 | The project lead found Georgia's source page; the posted files were byte-identical to what we had loaded | Hash your sources so you can prove it | same |
| 2026-11-04 | Rebuild coverage failed twice on real data, for two different database limits: one transaction too big, then too much load in a 10-second window. Measuring rows read per step turned the second fix from a guess into numbers | When it fails again, read the new error fresh; it may be a new problem | `devlog/2026-11-04-launch-prep.md` |
| 2026-11-04 | The admin overview still promised features as "coming next" that had shipped. The first AI audit fixed it but got two facts wrong itself; a second reviewer told to check each claim against the code caught both | Factual text needs a second reviewer who checks sources, not style | same |
| 2026-11-17 | An adversarial reviewer counted 5,600 words of text on the admin screens; one rule was explained five times on one page. Three builders cut it by more than half in one session | Count the words and the repeats; AI padding is easier to see as a number | `devlog/2026-11-17-copy-trim.md` |
| 2026-11-17 | Hours later the project lead said the cut went too far: tooltips like "Lower comes first." had lost their instructions. A second pass restored full sentences without bringing back the repeats | Cap repetition, not sentence length; brevity is not the same as clarity | `devlog/2026-11-17-copy-trim.md` |
| 2026-11-21 | Connecticut's file arrived with 374 drug codes (NDC), a code system the site had a placeholder for but no parser. Profiling the file first found that, plus a title block that would have become the column headers, before anyone uploaded it. Four builders fixed it in parallel; the real file then read 6,035 of 6,083 rows ready and 0 problems | Look at a new state's file before uploading it | `devlog/2026-11-21-connecticut-ingest.md` |
| 2026-11-23 | A full check passed on the wrong branch: switching to the update's branch failed silently. The installed version number gave it away before the merge | A green run proves only what it ran on | `devlog/2026-11-23-dependencies-and-release.md` |

## Numbers to collect

Start in M0; record per milestone in the devlog and total them here.

| Measure | How to get it |
| --- | --- |
| Hours of human time | Note start and end of each session |
| AI usage cost | Claude usage page / Console, per milestone |
| Hosting cost | Cloudflare billing page, monthly |
| Lines of code and of docs | `git diff --stat` per milestone |
| Tests and pass rate | `pnpm check` summary |
| States loaded, codes compared | Admin launch-readiness page |
| Usability results | `docs/usability.md` (M8) |
| Times the AI was wrong / a human was wrong, and how caught | Devlog "Corrections and surprises" |

## Running totals

| Milestone | Human hours | AI cost | Hosting | Notes |
| --- | --- | --- | --- | --- |
| Planning (2026-11-01) | not measured | not measured | $0 | Plan docs only |
| M0 step 1 (2026-11-01) | 0.1 (6 min) | not measured | $0 | Workspace, lint, typecheck |
| M0 step 2 (2026-11-01) | 0.2 (13 min) | not measured | $0 | Vue app, design tokens, light + dark |
| M0 step 3 (2026-11-01) | 0.4 (21 min) | not measured | $0 | Hono Worker, headers, strict CSP |
| M0 step 4 (2026-11-01) | 0.2 (14 min) | not measured | $0 | Test harness, `pnpm check`, theme menu; 21 tests |
| M0 step 5 (2026-11-01) | 0.2 (9 min) | not measured | $0 | Access JWT, site gate, robots.txt; 39 API tests |
| M0 step 6 (2026-11-01) | 0.3 (15 min) | not measured | $0 (public repo: free Actions) | CI, Dependabot, CodeQL, ruleset with no bypass |
| M0 step 7 (2026-11-01) | 0.2 (11 min build, plus account setup) | not measured | $0 | Cloudflare account, D1, R2, Access, CI deploys |
| M0 step 8 (2026-11-01) | 0.1 (8 min) | not measured | $0 | Builder agent; **M0 total ≈ 1.5 h of building** |
| M1 step 1 (2026-11-01) | 0.2 (12 min) | not measured | $0 | Schema, migrations, FTS5, drift check; 75 Vitest tests |
| M1 step 2 (2026-11-01) | 0.3 (17 min, incl. CodeQL fix) | not measured | $0 | Code normalization; 103 table-driven tests |
| M1 step 3 (2026-11-01) | 0.2 (12 min) | not measured | $0 | CMS reference codes: 107,173 rows, resumable loader |
| M1 step 4 (2026-11-01) | 0.1 (4 min) | not measured | $0 | Federal categories from the enacted law; keyword auto-mapping |
| M1 step 5 (2026-11-01) | 0.05 (3 min) | not measured | $0 | Pre-publish checks and diff; 21 tests |
| M1 step 6 (2026-11-01) | 0.05 (4 min) | not measured | $0 | Migrations and restore bookmark in the deploy; reference-data workflow |
| **M1 total** (2026-11-01) | **≈ 1.1 h** | not measured | $0 | 7 PRs; 276 tests (M0: 44); 107,173 reference codes |
| M2 step 1 (2026-11-01) | 0.1 (5 min) | not measured | $0 | Admin shell, audit log API and page; 17 new tests |
| M2 step 2 (2026-11-01) | 0.1 (8 min) | not measured | $0 | Watch dates page and banner; status.md table seeded into the app; CSRF write guard; 46 new tests |
| M2 step 3 (2026-11-01) | 0.1 (8 min) | not measured | $0 | Source upload to R2 with hash, type check and duplicate warning; 50 states + DC seeded; 41 new tests |
| M2 step 4 (2026-11-01) | 0.1 (11 min) | not measured | $0 | CSV/JSON/paste adapters in a Web Worker, column mapping and saved profiles; 33 new tests |
| M2 step 4b + dev:stop (2026-11-01) | 0.1 (~10 min) | not measured | $0 | Excel via `read-excel-file` (project lead's choice); `pnpm dev:stop`; 8 new tests |
| M2 step 5 (2026-11-02) | 0.6 (36 min) | not measured | $0 | PDF adapter; all five seed PDFs read (17,187 rows); 37 new tests, admin e2e project |
| M2 step 6 (2026-11-02) | 08:03–08:19 | not measured | $0 | Review table, CMS lookup for codes; NE questions 1,602 → 102; 62 new tests |
| M2 step 7 (2026-11-02) | 08:32–09:22 | not measured | $0 | Draft versions, server checks, diff + CSV; 3 bugs found only with real files or parallel tests |
| M2 step 8 (2026-11-02) | 09:25–09:37 | not measured | $0 | Publish (checked rows only, typed confirmations, R2 backup) and rollback; the three required safety tests |
| M2 step 9 (2026-11-02) | 09:41–09:46 | not measured | $0 | Category mapping screen and chapter overrides; publish stores keyword guesses |
| M2 step 10 (2026-11-02) | 09:50–10:05 | not measured | $0 (Claude API off) | AI cleanup: copy-paste prompt and an optional Claude button; est. $5–6 per large file if turned on |
| M2 step 11 (2026-11-02) | 10:08–10:14 | not measured | $0 | Four seed states through the UI (17,186 rows, 38 s); a wrong file stopped by typed checks |
| M2 step 12 + **M2 total** (2026-11-02) | 10:18–10:19; M2 ≈ 3.5 h over two days | not measured | $0 (+ $5 Workers Paid month) | Admin ingestion complete: 13 PRs (#20–#33), 615 Vitest + 9 admin e2e; four states, 17,186 rows through the UI |
| M3 step 1 (2026-11-02) | 13:25–13:30 | not measured | $0 | Public states API with an edge cache keyed on the data version; 8 new tests |
| M3 step 2 (2026-11-02) | 13:33–13:39 | not measured | $0 | Home map (51 shapes precomputed, 44 KB gzipped page), card, table view; a focus outline only a screenshot caught |
| M3 step 3 (2026-11-02) | 13:48–13:53 | not measured | $0 | State pages and their API; 12 new tests |
| M3 step 4 (2026-11-02) | 13:57–14:16 | not measured | $0 | Server-rendered pages for crawlers, JSON-LD, CSV/JSON downloads, sitemap; 19 new tests |
| **M3 total** (2026-11-02) | **≈ 1 h** (13:25–14:26) | not measured | $0 | 4 PRs (#37–#40); 658 Vitest + 24 e2e; map, state pages, crawler-readable HTML, downloads, sitemap |
| M4 step 1 (2026-11-02) | 14:57–15:08 | not measured | $0 | Compare API: one category aligned across states; 22 new tests; a deliberate break found dead code |
| M4 step 2 (2026-11-02) | 15:12–15:27 | not measured | $0 | Compare page: shareable URL, CSV, crawler HTML (noindex); 15 new Vitest + 4 e2e |
| **M4 total** (2026-11-02) | **≈ 0.5 h** (14:57–15:32) | not measured | $0 | 2 PRs (#42–#43); 695 Vitest + 28 e2e; compare by category, shareable URL, CSV |
| Nav bar (2026-11-02) | 15:47–15:54 | not measured | $0 | Header navigation and an All states page, at the project lead's request; 6 Vitest + 3 e2e |
| M5 step 1 (2026-11-02) | 16:36–16:47 | not measured | $0 | Unified categories tables and placement rule; built by a builder agent, one rule changed in review |
| M5 step 2 (2026-11-02) | 16:50–17:04 | not measured | $0 | CCSR loaded (75,725 codes → 66,762 rows); found 16 invalid codes in the seed lists |
| M5 step 3 (2026-11-02) | 17:12–17:38 | not measured | $0 | Admin screens for unified categories and mappings, with CCSR suggestions; 74 new tests |
| M5 step 4 (2026-11-02) | 17:40–17:59 | not measured | $0 | Placements and the overview API, computed in D1; Nebraska recompute ~0.1 s |
| M5 step 5 (2026-11-02) | 18:03–18:25 | not measured | $0 | Overview matrix at /compare; screenshots with real data caught a wrong label |
| M5 step 5b (2026-11-02) | 18:29–18:51 | not measured | $5/month (Workers Paid kept) | Federal categories now follow unified categories; one bug from a persisted test database fixed |
| M5 step 6 (2026-11-02) | 18:55–19:30 | not measured | Workers Paid | Category drill-down; a 3.4 s query found with real data became 0.04 s |
| M5 step 7 (2026-11-02) | 19:33–20:15 | not measured | Workers Paid | State-vs-state comparison and similarity; review caught 'only differences' hiding nothing |
| M5 step 8 (2026-11-02) | 20:18–20:35 | not measured | Workers Paid | Tile map on the home page |
| Map off home (2026-11-03) | 07:09–07:25 | not measured | Workers Paid | The project lead saw the 51-state preview and moved the tile map to the Map tab; one builder, 6 min |
| **M5 total** (2026-11-02) | **≈ 4.5 h** (15:59–20:40) | not measured | $5/month | 10 PRs (#47–#56); 1,023 Vitest + 52 e2e; three category levels, CCSR, five views; 8 builder agents |
| **M6 total** (2026-11-03) | **≈ 2.2 h** (10:31–12:40) | not measured | Workers Paid | 8 PRs (#69–#76); 1,365 Vitest + 64 e2e; code search over 107k reference codes, code pages for crawlers, like codes, a plain-language pass, contributor docs, a map fix; 7 builders + 2 reviewer agents, up to 3 at once |
| **M7 total** (2026-11-03) | **≈ 1.3 h** (13:34–14:55) | not measured | Workers Paid (the weekly dump needs it) | 3 PRs (#80–#82); 1,452 Vitest + 69 e2e; bulk remap with a preview, zip backup and restore, weekly cron with cleanup; 3 builders, 2 review rounds |
| **M8 steps 1–4, 6, 7** (2026-11-03) | **≈ 4 h** (15:16–19:20) | not measured | Workers Paid (rate limiting no extra charge) | 10 PRs (#85–#94); 1,683 Vitest + 271 e2e; launch gate page, About/methodology, icons and share image, Lighthouse 69 → 97, axe on 100 combinations, rate limits, cross-platform scripts with a Windows CI job; 8 builders + 1 security review agent |
| Launch prep (2026-11-04) | not measured (merges 11:04–00:23) | not measured | Workers Paid | 12 PRs (#96–#107); 1,806 Vitest + 271 e2e; legal doc, site mark, review fixes, paced rebuild, docs and admin copy passes; 3 releases |
| Batch load (2026-12-19) | ≈ 2.5 h (09:00–11:35) | not measured | Workers Paid | 12 state lists (about 98,800 entries) loaded on production by the AI driving the project lead's signed-in browser, one written guide section per state; every count checked after publish |

## Assets to capture for slides

- Screenshot of a raw state PDF next to the same codes in the compare view.
- The checks screen stopping a wrong file.
- Before/after of the home map as states get added.
- A short screen recording of loading a state end to end.
