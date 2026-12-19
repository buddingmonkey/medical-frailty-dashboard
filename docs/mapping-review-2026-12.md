# Mapping review, December 2026

Proposals saved on production on 2026-12-19 for the project lead to read and approve (project
lead's choice: "I propose, you approve"). **Nothing here is approved yet**, so the public pages
are unchanged: codes are still placed by their CCSR groups and shown as "Not yet reviewed".
Approve on **Admin → Mappings** (step 7) and confirm on **Admin → Federal categories** (step 8);
`docs/add-state-source.md` has the rules.

## How the proposals were made (step 7, comparison categories)

From each category's own suggestion on the Mappings page (the share of its ICD-10-CM codes that
fall in each comparison category's CCSR groups). Only published comparison categories.

| Case | Proposal | Basis, confidence |
| --- | --- | --- |
| The state has no categories ("(no category)": NE, IN, MI, MA) | **Place each code by its CCSR group** | admin judgement, high |
| One comparison category covers at least half the codes | That one, plus any other covering at least a quarter. "Close" when one covers 90% or more; otherwise "related" | CCSR agreement; high at 90%+, medium at 50%+, low below |
| No comparison category covers half the codes | **Place each code by its CCSR group** | CCSR agreement, medium |
| No ICD-10-CM codes (service, pharmacy and revenue categories) | Nothing: CCSR covers diagnoses only | — |
| Utah | The Tier 1 and Tier 2 categories of a topic get the same proposal, made from both tiers' codes together (project lead) | as above |
| Minnesota "Tier 2 utilization codes" | Nothing; federal category "State's own category (not in the law)" (project lead) | — |

Counts saved: 247 proposals across 16 states (LA 32, MT 68, NH 6, WA 70, OH 4, ME 5, UT 43,
NC 5, MN 4, NV 6, and one "(no category)" row each for NE, IN, MI, MA). Left as they were:
Connecticut (already approved, 18 targets) and Georgia (an older proposal with 16 targets).

## Worth a closer look before approving

- **Georgia:** its older proposal maps "(no category)" to 16 comparison categories as labels.
  For a list without categories, "Place each code by its CCSR group" (as NE, IN, MI and MA) is
  probably what was meant; with 16 labels, each code goes only to the targets whose CCSR groups
  it shares, which comes to nearly the same. Choose one.
- **Several targets on one category** (each code then goes only to the targets that share its
  CCSR groups, so a wide list does little harm):
  - LA "SUD / Primary Diagnosis" → Serious mental illness; Anxiety and trauma-related disorders;
    Other substance use disorders. Alcohol and opioid use disorder are missing because LA lists
    few of those codes there. Consider adding them, or by CCSR group.
  - MT "DMD / Other non-mood psychotic disorders" → Serious mental illness; Anxiety; Dementia.
  - MT "DMD / Schizotypal disorder" → Serious mental illness; Personality and eating disorders.
  - MT "SCMC / Endocrine/metabolic with complications" → CKD; Diabetes with complications;
    Parkinson's, MS and degenerative nerve diseases.
  - MT "SID-SDD-SPD / Brain injury sequelae" → Dementia; Personality and eating disorders.
  - NH "Blind or disabled SSA 1614" → Blindness and low vision; Paralysis and cerebral palsy.
  - WA "Other, Non-Classified" → Organ transplant; Cancer.
- **LA "Severe diabetes / Secondary Diagnosis Confirmatory"** → Blindness and low vision
  (close): these are diabetic eye codes. Correct by CCSR, but read the category first.
- **Utah:** 34 of its 43 diagnosis categories go "by CCSR group", because the 19 comparison
  categories do not cover topics such as amputations and fractures, dermatology or congenital
  conditions. A new comparison category would be a separate decision.
- The full list is on Admin → Mappings, state by state.

## Federal categories (step 8): what is left

Nothing was confirmed or changed here; a save on that page confirms, so it is left to the lead.

| State | Federal category comes from | To do |
| --- | --- | --- |
| WA, OH, NC, IN | The state's own federal column (rule 1) | Nothing |
| LA, NH | Confirmed mappings | LA: 6 pharmacy, service and pregnancy categories have none. Map them, or leave them as "Not yet classified" |
| MT | 51 confirmed, 17 guesses | Confirm or fix the 17 guesses (the new December categories) |
| ME, NV | Guesses from the federal names (5 and 6) | Confirm. NV "Serious or Complex Medical Condition\*" (pregnancy) should be serious or complex medical condition (project lead, 2026-12-16) |
| MN | 4 guesses; "Tier 2 utilization codes" none | Confirm the 4; set utilization to "State's own category (not in the law)" (project lead, 2026-12-19) |
| UT | 22 guesses, 26 none | Map the 26 (the topics named by tier); confirm the 22 |
| MI, MA | Suggestions by code from Indiana's list | **Confirm suggestions**, or set chapter overrides |
| GA, NE, CT | "(no category)": comparison placements, then chapter overrides | GA and NE need chapter overrides as before; NE's 690 new codes follow them |
