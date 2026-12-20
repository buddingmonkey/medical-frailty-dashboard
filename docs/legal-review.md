# Legal review: Medical Frailty Coding Dashboard

*Prepared for the legal team. The wording below was checked against the site's code on
19 December 2026. All of it is live as provisional wording, and none of it is final until the
legal team approves it.*

## About the site

The Medical Frailty Coding Dashboard compares the code lists that US states publish to mark
Medicaid members as "medically frail", which exempts them from the work requirements in H.R.1
(Pub. L. 119-21, §71119). The site shows each state's list next to the others, by code and by
category. It holds public state policy only, never patient data.

The site is not open to the public yet, and a sign-in is needed to view it. For that reason this
document quotes the text in full. The appendix holds the full About, Disclaimer, Privacy and
Accessibility pages.

## How to answer

For each item, write one of these: **Approve**, **Change to:** (the new wording), **Remove**, or
**Question:** (anything you need from us first). Words in [square brackets] are filled in by the
site; for example, [state] becomes "Georgia". Part 1 holds the decisions. Part 2 lists the public
wording page by page for a line-by-line check.

---

## Part 1: Decisions

### 1. Licence for the compiled lists

The site offers each state's list as a download (CSV and JSON), and describes the lists to search
engines as datasets. Search engines recommend naming a licence for a dataset. The site names none
until you decide.

**Question:** Which licence, if any, should the compiled lists and downloads carry? The source
documents are public state records; the site adds its own categories, matching and notes.

### 2. Qualification badges (each state's rule for a code)

Each code shows a badge for the state's rule on whether that code, by itself, is enough to count
as medically frail. The badges describe the state's rule, never whether a person is eligible. The
heading over them is "State’s rule" on state and code pages, and "State rules" on a category's
code table.

| Badge | Help text |
| --- | --- |
| Enough by itself | The state’s list says this code, by itself, meets its medically frail criteria. |
| Needs another code or documentation | The state says this code counts only with another listed code or documentation. |
| Supporting only | The state treats this code as supporting evidence; it never counts by itself. |
| State doesn’t say | The state’s document does not say whether this code is enough by itself. |

Each badge also says where the rule came from: "Stated by the state" or "Inferred by this site
from the state’s documents (not stated by the state)". Counts read, for example, "Enough by
itself: 3 states (1 inferred)". The Single codes table can be filtered to "Only codes that are
enough by themselves in at least one state (by the state’s rule)".

On code pages, a site setting can already hide the inferred badges, or all badges.

**Questions:**

1. Keep, reword or remove the badges?
2. May the site show a rule it inferred, labelled as inferred? Example: Louisiana's "Code
   Designation" column, whose meaning we have asked the state to confirm.
3. Should the badge read "Enough by itself (state’s rule)" everywhere, or is the heading enough?

### 3. Federal category labels

The site sorts each state's categories into the five groups in the law (Social Security Act
§1902(xx)(9)(A)(ii)(V)), plus two of its own. Each label is shown with the law's text.

| Clause | Label | Text shown with it |
| --- | --- | --- |
| (aa) | Blind or disabled | who is blind or disabled (as defined in section 1614) |
| (bb) | Substance use disorder | with a substance use disorder |
| (cc) | Disabling mental disorder | with a disabling mental disorder |
| (dd) | Physical, intellectual or developmental disability | with a physical, intellectual or developmental disability that significantly impairs their ability to perform 1 or more activities of daily living |
| (ee) | Serious or complex medical condition | with a serious or complex medical condition |
| none | State’s own category (not in the law) | The state uses a category that does not fit the five groups in the law. |
| none | Not yet classified | This site has not yet assigned a federal category to these entries. |

**Questions:**

1. Approve the labels?
2. The site files **dementia** under (cc) and **chromosomal conditions** under (dd). The About
   page says these are the site's choices and that a state may place them differently. Approve?

### 4. Court ruling note

The About page has a dated note (as of 3 November 2026) on *Massachusetts v. Oz* (D. Mass.,
decided 29 October 2026) and the pending *Taylor v. Kennedy* (D. Md.). It says "This note is not
legal advice." Full text: appendix, About, "Court rulings". The note says the time to appeal runs
to about the end of December 2026.

**Questions:** Is the note accurate and fair? Should it stay, and how often should it be
re-dated?

### 5. Footer, Disclaimer and Privacy pages

Footer on every page, followed by a "Disclaimer" link:

> Codes are copied from each state’s published documents. This site is not an official source
> and does not determine eligibility. It holds no patient data.

The home page intro ends "It does not decide anyone’s eligibility." The Disclaimer page has four
sections: Not an official source, Not an eligibility decision, Not legal advice, and Accuracy
(which says "The site is provided as is, without warranty."). The advice to check the state's
document before relying on a code is on the Disclaimer page, not in the footer.

The Privacy page describes Cloudflare Web Analytics, which is built but switched off. When on, it
"counts page views and how fast pages load, by page, referring site, browser and country. It sets
no cookies, stores nothing in your browser and does not track you across sites."

Full text of both pages: appendix.

**Question:** Approve, or change, the footer, the Disclaimer page and the Privacy page?

### 6. Code text owned by others: CPT, SNOMED CT and drug codes

The site's rule is to show a code's description only as the state published it, with a link to
the state's document. It never adds descriptions from the code set's owner. The same rule applies
to every licensed code set below.

**CPT (American Medical Association).** Footer notice on every page:

> CPT is a registered trademark of the American Medical Association. This site shows CPT
> descriptions only as states published them.

The full notice is on the About page (appendix, "CPT codes (AMA notice)"). A code page for a CPT
code says "CPT descriptions are not shown here. Each state below shows the text it published,
with its source." The downloads and the table CSVs carry the states' descriptions in bulk, CPT
text included.

Most states write their own CPT text. Michigan's list instead reprints AMA short descriptors (8
codes, for example "Chemo iv infusion 1 hr"), and every page of its PDF says: "CPT codes,
descriptions and two-digit modifiers only are copyright American Medical Association. All Rights
Reserved."

**SNOMED CT (SNOMED International).** North Carolina's list has about 11,000 SNOMED CT concepts
with descriptions. The project lead decided (16 December 2026) to add SNOMED CT as a code system
so they can load. In the US, the National Library of Medicine distributes SNOMED CT under the UMLS
license, which has terms for products that show SNOMED CT content.

**Drug codes (First Databank).** Louisiana's pharmacy rows include 3-character drug class codes
(for example `H2G` "ANTIPSYCHOTICS,PHENOTHIAZINES"), which look like First Databank's licensed
HIC3 classes (not confirmed). The site also has a code system for First Databank MedIDs, which
some state lists use. The site shows only the state's own text for both.

**Questions:**

1. Is showing a state's own published CPT text, with its citation, acceptable, including in bulk
   downloads?
2. Does that cover AMA text that a state reprints under the AMA's notice (Michigan), or should
   the site show those codes without descriptions?
3. May the site show SNOMED CT codes and descriptions as a state published them, or does it need
   a UMLS license, or should it show the codes without descriptions?
4. May the site show First Databank codes and the state's text as published?
5. Approve the short and full AMA notices?

### 7. Permission for AI training

The site's `robots.txt` tells crawlers:

> Content-Signal: search=yes, ai-input=yes, ai-train=yes

That allows search engines, AI answers and AI training. The project lead chose this (1 November
2026) so that AI tools give correct answers about the lists. Because some pages quote CPT text
(item 6), you may prefer `ai-train=no`.

**Question:** Keep `ai-train=yes`, or change it to `no`?

### 8. CCSR citation

The comparison categories use AHRQ's Clinical Classifications Software Refined (CCSR) for
ICD-10-CM, v2026.1, cited by name with a link. AHRQ's site states no terms of use.

**Question:** Is the citation enough, or is a notice needed?

### 9. Two comparison rules the site applies as best guesses

1. When two states are compared, a code marked "State doesn’t say" in one state is **not**
   counted as a difference from the other state.
2. When the site maps a whole ICD-10-CM chapter to a federal category, a code in that chapter
   counts as confirmed even if it is in no comparison category.

Both were kept as built at the 2 November 2026 review.

**Question:** Approve these rules, or should the site change them?

### 10. Categories and groups first drafted by AI

The 19 starting comparison categories and the 8 "like code" condition groups (Cancer and
chemotherapy, Kidney failure and dialysis, Organ transplant, HIV, Serious mental illness,
Substance use disorder, Hemophilia and clotting factor disorders, Multiple sclerosis) were first
drafted by AI. Their labels, definitions and members are drafts, and the groups' CPT ranges are
numbers only, not checked against a CPT file. The About page says the first set "was drafted with
the help of AI", and the site calls like codes "not an official crosswalk".

**Question:** May these drafts stay public with that note while experts review them, or should
they be hidden until reviewed?

### 11. Search: word forms

Search over CMS code descriptions matches word forms ("disorders" finds "disorder"); search over
the states' own text does not. So a word can find a code through the CMS text and miss it in a
state's text. The project lead chose to leave this as is (3 November 2026).

**Question:** Does the search page need to say this?

### 12. Pregnancy codes filed as medical frailty

Maine's list files 43 pregnancy and delivery codes under "Serious or Complex Medical Condition",
for example `O80.*` ("Encounter for full-term uncomplicated delivery"), and names no separate
pregnancy exemption. New Hampshire treats pregnancy and postpartum as a separate exclusion, not
medical frailty, and the site shows New Hampshire's pregnancy rows under a state-specific category
(project lead, 3 December 2026). Massachusetts and Minnesota also say pregnancy is handled outside
their lists.

**Questions:**

1. May the site show Maine's pregnancy codes under Serious or Complex Medical Condition, as Maine
   filed them?
2. Should the site add a note where one state counts pregnancy as medical frailty and another
   treats it as a separate exclusion?

### 13. Medicaid expansion

H.R.1's work requirement, and so the medically frail exemption, applies to the Medicaid expansion
group (§1902(xx)(9)(A)(i)(I)). It also applies to adults aged 19 to 64 enrolled "under a waiver
of such plan that provides coverage that is equivalent to minimum essential coverage"
(§1902(xx)(9)(A)(i)(II)). The project lead decided (19 December 2026) that admins mark each state
as full expansion, partial expansion (waiver) or no expansion, and that the site shows this
wherever a state appears. The fact is said once per row or view, with the explanation in the
marker's tooltip.

**No expansion.** A state without a list is drawn with a grey hatch on the maps and is not counted
among the states still to publish. A state that publishes a list anyway shows it like any other
state.

- Marker beside the state's name, and status in tables and the map key: "No Medicaid expansion".
  A map tile reads "No expansion".
- Tooltip and note for a state without a list: "Has not adopted Medicaid expansion, so it does not
  need to exempt medically frail members." The state page starts it with the state's name.
- Tooltip and note for a state with a list: "Has not adopted Medicaid expansion. This list is from
  the state’s own program."
- State pickers: "Texas (no Medicaid expansion)".
- Under a search result: "Georgia has not adopted Medicaid expansion; its list is from the state’s
  own program." (plural: "… have not adopted Medicaid expansion; their lists are from the states’
  own programs.")

**Partial expansion (waiver).** Such a state is treated as one that needs a list: normal map
colours, "No list yet" without one, and counted among the states still to publish.

- Marker: "Partial Medicaid expansion". State pickers: "Wisconsin (partial Medicaid expansion)".
- Tooltip, and the note on the map's card and the state page: "Covers some adults through a
  Medicaid waiver instead of full expansion. The work requirement can apply to waiver coverage."

**Count line** on the home page and All states, after "[N] of the 50 states and DC have a list on
this site.": "[N] states have not adopted Medicaid expansion." With partial states: "[N] states
have not adopted Medicaid expansion, and [M] have a partial expansion through a waiver." Each
number counts every such state, with a list or not.

**Questions:**

1. Is it right to say a state without expansion "does not need to exempt medically frail
   members"?
2. Is "the state’s own program" a fair description of a list such a state publishes?
3. Does a waiver that covers some adults (not the whole expansion group) meet "equivalent to
   minimum essential coverage", and is "The work requirement can apply to waiver coverage" a fair
   summary?

---

## Part 2: Public wording by page

Every string below is live and provisional. The public wording was shortened on 17 November 2026
at the project lead's request; none of it, before or after, has had legal review. Please mark any
you want changed.

### Every page

- Footer text (item 5) and AMA notice (item 6).
- Footer links: About and methodology, Disclaimer, Privacy, Accessibility, Source code, Report a
  problem (opens a GitHub issue form).
- "Data last updated [date]"

### Home page

- Title: "Medical Frailty Coding Dashboard"
- Tagline: "Compare the code lists US states use to mark Medicaid members as medically frail."
- Intro: "Medicaid members who are medically frail are excluded from the H.R.1 work requirements.
  States publish lists of the diagnosis and service codes they use to identify these members, and
  this site places those lists side by side. It does not decide anyone’s eligibility." ("Excluded
  from" follows the statute's term, "specified excluded individuals".)
- Count line (item 13).
- Tooltip on the word "entries" (also on All states and state pages): "An entry is one line of a
  state’s list: a single code, or a group of codes written with a wildcard or a range."
- Under the federal counts (also on state pages): "A code can count under more than one federal
  category, so these counts can add up to more than the number of entries." When some mappings
  are not reviewed: "* These counts include automatic suggestions that have not yet been
  reviewed."
- "Read the law" links; map prompt "Point at a state on the map, or tab to it, to see its list.";
  link "See one category across the country on the map".

### All states and state pages

- Status words: "List on this site", "List announced, not on this site yet", "No list yet", and
  "No Medicaid expansion" (item 13).
- A state without a list: "[State] has announced a medical frailty code list; this site has not
  added it yet." or "This site knows of no published medical frailty code list for [state].",
  then "Know of a published medical frailty code list for [state]? Tell us on GitHub".
- Dates: "Date on the state’s document", "No date on the document", "Added to this site", and
  per source "[PDF] · state’s date [date] · retrieved by this site [date]".
- Count tables: "Entries by code system", "Entries by federal category", "Entries by the state’s
  rule on whether a code is enough by itself".
- Categories intro: "This table shows how [state]’s own categories line up with the five federal
  categories in the law." with the link "How categories are assigned" (About, "How mapping and
  review work").
- Review status: "Reviewed", "Not yet reviewed (automatic suggestion)", "Not yet reviewed
  (suggested from [state]’s list)", "Stated by the state". Each is explained on About.
- Similar states, and States side by side: "Similarity is the share of codes the two lists have
  in common, from 0 (nothing shared) to 1 (identical). It compares every billable ICD-10-CM code
  each list includes (listed, or covered by a wildcard or range) plus each list’s other entries,
  each counted once." Tooltip on "Similarity (0–1)": "This is the Jaccard index, which divides
  the number of codes both lists include by the number of codes in either list."

### Compare: tabs and Categories

- Tabs: Overview, Categories, Map, Overlaps, States side by side, Single codes.
- Categories intro: "These are this site’s own categories, used to measure every state’s list the
  same way. They are not a state’s or CMS’s categories. Choose one to see its codes and how many
  states include each." with the link "How the comparison categories were built".

### Overview ("How much of each category each state lists")

- Intro: "Each row is a state, and each column is one of this site’s comparison categories,
  grouped under its federal category. Select a number to open that category’s codes with the
  state highlighted."
- Above the table: "Each number is the share of the category’s billable ICD-10-CM diagnosis codes
  that the state’s list includes, either listed one by one or covered by a wildcard or range."
- "Reading this table" notes, including "Overall is the plain average of the state’s percentages
  across every category (each category counts the same, whatever its size). It is not a measure
  of how many people the list reaches."
- Not-reviewed note (also on the Map tab): "* Not yet reviewed means that some of the state’s
  entries were placed in the category automatically, by the CCSR group of their code, and this
  site has not yet checked those placements against the state’s own categories. The number may
  change after review."
- The card shown on a cell: "Covers [n] of the category’s [d] diagnosis codes"; "[n] entries
  placed here; [q] are enough by themselves ([p]%)" or "… none is enough by itself"; "Every
  placement here was reviewed" or "Not yet reviewed: some entries were placed here
  automatically, by the CCSR group of their code".

### A category's codes

- "A comparison category is this site’s own grouping of codes, which lets every state’s list be
  measured the same way."
- Headings "States that include it" and "State rules"; counts such as "2 of 4 states" and "Enough
  by itself: 3 states (1 inferred)".
- Count note: "A state includes a code when its list has the code itself or a wildcard or range
  that covers it. Each count is out of the states with a list on this site. Codes are grouped by
  their first three characters (ICD-10-CM) or by code system."
- Filters: "Included by every state with a list", "Included by fewer than half", "Included by
  one state only", "Also show codes no state includes".

### Map tab ("One category, every state")

- Intro: "Choose a comparison category to see, for every state, the share of its diagnosis codes
  that the state’s list includes. Select a state to see its codes in that category."
- For a category marked †: "† This category has no reference list of diagnosis codes, so each
  number is the share of the entries any state lists there."
- Tile words: "No list", "No expansion" (item 13), "None".

### Overlaps tab ("Which states list the same codes")

- Intro: "Choose a comparison category to see the groups of states whose lists include exactly
  the same codes in it."
- Note: "Every state in a row includes its codes and no other state does; each code is in one row
  only, and rows are sorted by how many codes they have. A state includes a code when its list
  has the code itself or a wildcard or range that covers it. A wildcard or range placed in the
  category counts as one code. Only states that include at least one code in the category are
  shown."
- Rows: "[N] codes listed by exactly these [K] states: …", "[N] codes listed only by [state]",
  "[N] codes listed by all [K] states that list codes in this category".
- **Question:** "exactly" carries the meaning (those states and no other). Is the heading clear
  without it?

### States side by side

- Landing: "Compare the lists of 2 to 4 states code by code. Start from your state to see the
  states whose lists are most like it, or choose the states yourself. Only states with a list on
  this site can be chosen." and "Fewer than 2 states have a list on this site yet."
- Intro (applies item 9): "This page shows where these states’ lists differ, grouped by
  comparison category. A code differs when some of the states include it and others do not, or
  when all include it with different rules on whether it is enough by itself. “State doesn’t say”
  is not counted as a difference."
- Notes: "These counts are entries from the chosen lists (a single code, a wildcard or a range
  each). A state includes an entry when its list has it or covers it with a wildcard or range."
  and "Similarity compares the expanded ICD-10-CM codes, so it is on a different basis from the
  counts."

### Single codes ("Compare single codes")

- Intro: "Choose a federal category, or one state’s own category, and the states to compare. Each
  row is one code, wildcard or range, and each state’s column shows whether that state’s list
  includes it, and how."
- Legend, under every code table (also on About):

| Word | Meaning |
| --- | --- |
| Listed | The state’s list has this code, wildcard or range itself. |
| Covered by a broader entry | A wildcard or range on the state’s list includes it. |
| Narrower codes listed | The state lists some of the more specific codes under it, but not this code itself. |
| Not listed | The state has a list on this site, and the code is not on it in any form. |
| No list on this site | This site has no list from the state yet, so nothing is known about the code. |
| Badges | A badge shows the state’s rule on whether the code is enough by itself. “Inferred” means this site worked the rule out from the state’s documents, because the state does not say so directly. |

- Also: "As published by [state]", "No description from CMS or the state", "State’s category:",
  "Download this table (CSV, [N] rows)" (item 6), and the state picker ("States to compare: 3
  chosen (Georgia, Montana, Nebraska)", "All states with a list", "To compare a state’s own
  category, turn on JavaScript or start from the state’s page.").

### Code pages

- Title: "[code] [CMS text]: medical frailty status in [N] states" ("CPT [code]: …" when there is
  no CMS text).
- Summary: "[n] of [N] states with a list on this site include [code]."; "[State]’s list includes
  [code] through its entry [entry]. State’s rule: [badge] (inferred by this site)."; "[State]’s
  list does not include [code] itself, but lists [n] more specific codes under it."; "Last
  updated on this site [date]."
- Headings: "Included", with "These states’ lists include this code, either listed itself or
  covered by a wildcard, a range or a parent code."; "Not included", with "These states’ lists do
  not include this code. Listing only more specific codes under it does not count."
- Description notes: "Official description from the CMS code set (public domain)."; "CPT
  descriptions are not shown here. Each state below shows the text it published, with its
  source."; "No official description in the CMS code sets this site holds. Each state below shows
  the text it published, with its source."
- Like codes (item 10): "A like code is a code in another code system that points at the same
  condition, such as a cancer diagnosis for a chemotherapy service; it does not mean the state
  lists or counts this code." and "These states’ lists do not include this code. Condition groups
  are a short list this site keeps by hand, not an official crosswalk."
- For search engines, a code with no CMS text is named by the first listing state's own text,
  marked "As published by [state] ([document])".

### Search

- Intro: "Find a diagnosis or service code and see which states list it. Type a code number or
  words from its description." (The search-engine description adds "as a sign of medical
  frailty".)
- "Text published by [state]"; "Listed by [n] of [N] states with a list on this site: [names]."
- The expansion sentence under a result (item 13).

### Other

- The 19 comparison categories' labels and definitions, and the 8 condition groups (item 10).
- `/llms.txt`, a summary for AI tools: "Each published list as CSV (one row per entry) and JSON,
  with the source citation on every entry." Beside each state with a list it gives the state's
  expansion note (item 13).
- Category pages describe themselves to search engines as datasets, with no licence (item 1).

---

## Appendix: full text of the policy pages

Exported from the site's code on 19 December 2026. Links to other pages on the site are shown as
plain text.

### Disclaimer (`/disclaimer`)

*Search-engine description:* This site compares published state Medicaid medical frailty code lists. It is not a state or federal source, does not decide eligibility and is not legal advice.

#### Not an official source

This site is not run by any state, CMS or other government agency. It copies code lists from documents states published. The state’s own document is the authority; check it before relying on a code. Each state page links to its documents.

#### Not an eligibility decision

A code on a list does not mean a person is medically frail, and a code missing from a list does not mean they are not. Each state decides, under its own process. Badges such as “Enough by itself” describe a state’s list, not a person.

#### Not legal advice

Nothing on this site is legal advice, including the notes on the law and on court rulings. For advice about a particular situation, ask a lawyer or the state Medicaid agency.

#### Accuracy

Lists are checked and reviewed before they are published, but mistakes can happen and states change their lists. The site’s categories, mappings and numbers are its own work, explained on the About page. The site is provided as is, without warranty. [Report a problem](https://github.com/buddingmonkey/medical-frailty-dashboard/issues/new?template=data-error.yml) if you find one.

### Privacy (`/privacy`)

*Search-engine description:* This site sets no cookies for visitors and collects no personal data. It holds no patient data: only the code lists states publish.

#### No personal data

The public site collects no personal data: there are no accounts, forms or sign-ups for visitors. It holds no patient data; it compares published code lists only.

#### Cookies and analytics

The public site sets no cookies. It may use Cloudflare Web Analytics to learn which pages people use: it counts page views and how fast pages load, by page, referring site, browser and country. It sets no cookies, stores nothing in your browser and does not track you across sites. Your light or dark theme choice is kept only in your own browser.

#### Sign-in

Only the site’s admins, and testers before launch, sign in, through Cloudflare Access. Visitors to the public site never need to sign in.

#### Logs

The site runs on Cloudflare. Its request logs leave out the query string of each address, so what you type into search is not logged.

#### Reporting a problem

Problem reports go to GitHub, under GitHub’s own privacy terms. Anything written there is public. Please do not include patient or member information.

### About and methodology (`/about`)

*Search-engine description:* How this site collects state Medicaid medical frailty code lists, matches codes, builds its categories and works out its numbers, with a guide to the downloads.

This page explains where the lists come from and how every number and label on the site is worked out.

#### What this site is, and is not

Under H.R.1 (Pub. L. 119-21), Medicaid members who are medically frail are excluded from the new community engagement (work) requirements. States are publishing lists of the diagnosis and service codes they use to find those members. This site collects those lists and puts them side by side.

- It is not a state or federal source. Each state’s own document is the authority; every state page links to it.
- It does not decide anyone’s eligibility. Whether a person is medically frail is decided by their state, under its own process.
- It holds no patient data. It compares published code lists only: no names, member numbers or claims are uploaded, stored or shown.
- It is not legal advice. See the disclaimer.

#### Where the lists come from and how they are dated

Every list comes from documents a state published, such as a PDF, a spreadsheet or a web page. Each state page lists those documents with a link, the date the state put on the document (when it gives one) and the date this site retrieved it. Each entry also records where in the document it came from.

An admin uploads the state’s file, the site reads it and checks it, and an admin reviews the result before it is published. When a state updates its list, the new list is published as a new version and the state page keeps the version history.

- **Date on the state’s document:** The date the state printed on its list, or on its newest source document.
- **Added to this site:** When this site published that version of the list.
- **Last updated on this site:** When this site last changed the state’s public data: a new version, or a change in how its categories are mapped.

Descriptions of ICD-10-CM and HCPCS codes come from the public code files of the Centers for Medicare & Medicaid Services (CMS). Where a state published its own description, the site says so and names the state.

#### How codes are matched

Codes are compared without dots or capital letters, so F20.0 and f200 are the same code. States write their lists in different ways, so one line of a list (an entry) can be a single code or a group of codes:

- A wildcard, such as F31.* or C34.x, includes every code that starts with F31 or C34.
- A range, such as E08.621–E08.622, includes the codes of the same length between its two ends. A range whose ends are wildcards, such as F41.*–F42.*, includes both whole categories.
- A bare category, such as F20, may or may not mean the codes under it. Where the state does not say, an admin decides for that state.

For any code, each state shows one of these:

- **Listed:** The state’s list has this code, wildcard or range itself.
- **Covered by a broader entry:** A wildcard or range on the state’s list includes it.
- **Narrower codes listed:** The state lists some of the more specific codes under it, but not this code itself.
- **Not listed:** The state has a list on this site, and the code is not on it in any form.
- **No list on this site:** This site has no list from the state yet, so nothing is known about the code.

A narrower code never includes its parent: a state that lists F31.2 does not list F31. “Listed” and “Covered by a broader entry” together are what this site means when it says a state’s list includes a code. Counts of states (“3 of 4 states”) count only states with a list on this site.

#### What “like” codes are

There is no official crosswalk between diagnosis codes (ICD-10-CM) and service codes (CPT and HCPCS). To help compare a state that lists a service with one that lists a diagnosis, this site keeps a short list of condition groups by hand, such as cancer or kidney failure and dialysis. Each group names codes in several code systems that point at the same condition.

On a code’s page, a state whose list does not include the code may show its codes from another code system in the same group, under “Like codes”. A like code is never a match: the state keeps its real status, such as “Not listed”, and the like codes appear in a separate section. The first groups were drafted with the help of AI; only groups an admin has checked and published are used.

#### The state’s rule and “inferred”

States differ on whether a listed code is enough by itself. A badge shows the state’s rule for a code. It describes the state’s list, never whether a person is eligible.

- **Enough by itself:** The state’s list says this code, by itself, meets its medically frail criteria.
- **Needs another code or documentation:** The state says this code counts only with another listed code or documentation.
- **Supporting only:** The state treats this code as supporting evidence; it never counts by itself.
- **State doesn’t say:** The state’s document does not say whether this code is enough by itself.
- **Inferred:** Inferred by this site from the state’s documents (not stated by the state). Some states do not say their rule in so many words, but their documents make it clear enough to show. Such badges are marked “inferred” until the state confirms them.

A tier label (for example “Tier 1”) is always shown as the state wrote it. To check a state’s rule, read its documents, linked under Sources on its state page.

#### Categories: federal, comparison and the state’s own

Codes are grouped at three levels.

- **Federal categories:** The five groups in the law ([Social Security Act §1902(xx)(9)(A)(ii)(V), added by Pub. L. 119-21 §71119](https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm)), plus two of this site’s own for codes that fit none of them or are not yet classified:
- **Comparison categories:** This site’s own grouping, so every state’s list can be measured the same way. They are not a state’s or CMS’s categories. Most are built from the diagnosis groups of AHRQ’s Clinical Classifications Software Refined (CCSR). The first set was drafted with the help of AI; admins edit each one and publish it. Each comparison category is filed under one federal category.
- **The state’s own categories:** Exactly as the state wrote them, such as “SMI” or “Tier 2”.

- (aa) Blind or disabled
- (bb) Substance use disorder
- (cc) Disabling mental disorder
- (dd) Physical, intellectual or developmental disability
- (ee) Serious or complex medical condition
- State’s own category (not in the law)
- Not yet classified

Where a comparison category sits among the federal categories is this site’s choice, not the law’s or CMS’s. For example, this site files dementia under (cc), a disabling mental disorder, and chromosomal conditions such as Down syndrome under (dd), a physical, intellectual or developmental disability. A state may place them differently.

A code can fall in more than one comparison category, so it can count under more than one federal category.

CCSR: Clinical Classifications Software Refined (CCSR) for ICD-10-CM Diagnoses, v2026.1. Healthcare Cost and Utilization Project (HCUP). Agency for Healthcare Research and Quality. [About the CCSR (AHRQ)](https://hcup-us.ahrq.gov/toolssoftware/ccsr/dxccsr.jsp)

#### How mapping and review work

Each state’s own categories are mapped to comparison categories by an admin, or the admin decides that the state’s categories are not meaningful groups and each code is placed by its CCSR group instead. Until an admin approves a mapping, the site places codes automatically by their CCSR group.

Where the state’s list names a federal category for a code, this site uses that category (“Stated by the state”). Otherwise the entry takes the federal category of the comparison category its code falls in; a code in no comparison category takes the federal category mapped to the state’s own category. Where another state’s list names a federal category for the same code, or for codes like it, this site may suggest that one instead (“suggested from” that state’s list).

- **Reviewed:** An admin checked and approved how this state category is mapped.
- **Not yet reviewed (automatic suggestion):** The site suggested the mapping automatically and nobody has checked it yet. Numbers that depend on it may change after review.
- **Not yet reviewed (suggested from another state’s list):** Another state’s list names a federal category for each of its codes. The site suggested the same one for this code, or the one most codes like it have there, and nobody has checked it yet. The status names that state.
- **Stated by the state:** The state’s own list names the federal category for these codes, and this site uses it as published.

Every change an admin makes is recorded in an audit log.

#### How the overview’s numbers are worked out

Each comparison category built from CCSR groups has a reference list: every billable ICD-10-CM diagnosis code in those groups, from the current CMS release. A state’s number for the category is the share of that reference list its list includes, listed one by one or covered by a wildcard or range.

- Only billable ICD-10-CM codes count toward the share. Entries in other code systems (CPT, HCPCS, drug classes) count as entries but not toward the share, so a state that relies on service codes shows a low number.
- A category marked † has no reference list (no CCSR groups). Its number is the state’s distinct entries in the category as a share of the distinct entries every state lists there.
- A share above zero never shows as 0%, and one below 100% never shows as 100%. Shades: 75% or more, 25–74%, 1–24%, and none.
- Overall (average) is the plain average of the state’s shares across the categories, so every category counts the same whatever its size. It is not a measure of how many people a list reaches.
- “Similar states together” orders the states so that each one sits next to the state whose shares are closest to its own.

#### How similarity between two states is worked out

Similarity is the share of codes two lists have in common, from 0 (nothing shared) to 1 (identical). It is the Jaccard index: the codes both lists include, divided by the codes either list includes.

- Each list’s codes are every billable ICD-10-CM code it includes (listed, or covered by a wildcard or range), plus its entries in other code systems, each counted once.
- A category code listed without the codes under it, or a code that is not in the current CMS release, adds nothing.
- It is worked out again whenever a state’s list is published.

#### What the downloads contain

Each state page offers its list as CSV and JSON. Every row is one entry of the published list. CSV columns:

- **state:** The state’s two-letter code.
- **code_system:** ICD-10-CM, CPT, HCPCS, revenue code, drug class or other.
- **code:** The entry as the state wrote it.
- **code_normalized:** The same code without dots, in capitals.
- **match_kind:** exact (one code), prefix (a wildcard) or range.
- **range_end:** The last code of a range, normalized; empty otherwise.
- **includes_children:** yes or no: whether a code includes the codes under it; empty when not set.
- **description_published:** The state’s own description, exactly as published; empty if it gave none.
- **state_category, state_subcategory:** The state’s own category.
- **federal_categories:** The federal categories the entry counts under, joined by “; ”.
- **tier:** The state’s tier label, as published.
- **qualification:** The state’s rule (see the badges above).
- **qualification_basis:** Whether the state stated the rule or this site inferred it.
- **source_title, source_url, source_date, source_locator:** The state’s document, its link and date, and where in it the entry is.

The JSON file has the same fields with camelCase names, plus the version, the date on the state’s document, when this site last updated it, and the source documents once.

The code tables (single codes, a category’s codes, states side by side) download as CSV with a description and, per state, the status words used on the page.

- **description_source:** Where the description came from: CMS (the public ICD-10-CM or HCPCS file), or the two-letter code of the state whose published text is shown. Empty when neither gives one. CPT codes never have a CMS description.

#### Court rulings

As of November 3, 2026. This note is not legal advice.

On October 29, 2026, the U.S. District Court for the District of Massachusetts decided [Massachusetts v. Oz (No. 1:26-cv-12962)](https://hpmmatters.publichealth.gwu.edu/sites/g/files/zaxdzs6671/files/2026-10/MSJ%20Decision%20(Mass%20v.%20Oz)%20(1).pdf). The court vacated a requirement CMS added in its interim final rule (42 CFR 435.554(c)(5)(i)): that a condition must significantly impair a person’s ability to meet the work requirement, on top of the five categories in the law. It issued a permanent injunction, with a six-month stay of enforcement for the 26 plaintiffs (25 states and DC).

- The opinion does not strike down any state’s code list, tiers or rules for combining codes. States may change their rules in response; this site shows each list as the state published it.
- Some secondary sources say the ruling applies nationwide. This site has not confirmed that from the opinion.
- This site found no appeal as of November 1, 2026; the time to appeal runs to about the end of December 2026.
- A related case, Taylor v. Kennedy (D. Md. No. 1:26-cv-03705, filed September 18, 2026), is pending.

#### CPT codes (AMA notice)

CPT® is a registered trademark of the American Medical Association (AMA). CPT code descriptions are copyrighted by the AMA. This site does not include the AMA’s CPT descriptions. Where a CPT code has a description here, it is the text the state published, shown with a link to the state’s source document.

#### Report a problem

If a code, description, category or date does not match the state’s document, or you know of a state list this site does not have, [report it on GitHub](https://github.com/buddingmonkey/medical-frailty-dashboard/issues/new?template=data-error.yml). A free GitHub account is needed. Please do not include any patient or member information.

For anything else, such as a broken page, [open an issue](https://github.com/buddingmonkey/medical-frailty-dashboard/issues/new). The [source code](https://github.com/buddingmonkey/medical-frailty-dashboard) is public.

### Accessibility (`/accessibility`)

*Search-engine description:* This site aims to meet WCAG 2.2 level AA. How it is tested, in light and dark themes, and how to report a barrier.

#### Our goal

This site aims to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA, so that everyone, including people who use a screen reader, a keyboard or zoom, can read and compare the lists.

#### How it is tested

- Automated checks (axe) run on every public page type before each release, in both the light and the dark theme.
- Every page works with a keyboard alone, and every table is a real table.
- The map has a table with the same facts.
- The main pages work without JavaScript.

#### Report a barrier

If something on the site is hard or impossible for you to use, [tell us on GitHub](https://github.com/buddingmonkey/medical-frailty-dashboard/issues/new). Say which page and what happened. A free GitHub account is needed.
