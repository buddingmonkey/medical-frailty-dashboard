# What is this site?

This site compares the Medicaid codes that US states use to designate medical frailty.

H.R.1 (Pub. L. 119-21) requires many people to meet work requirements to qualify for Medicaid. One exemption covers people who are medically frail. The law gives some specification of what counts as medically frail, but leaves the specifics to the states.

States are now publishing their criteria. These criteria reduce to Medicaid codes that serve as the prerequisite for qualifying as medically frail. Each state uses a different set of codes, and sometimes different types of codes. ICD-10 codes are diagnoses, such as a cancer diagnosis. HCPCS and CPT codes are service codes, such as those for chemotherapy or radiation. States publish their lists in different formats: some online, some in spreadsheets, and some in large PDF files.

The site's goal is to take this disparate information and make it comparable across states. Its primary users are state Medicaid directors and their staff, providers and provider associations, and healthcare advocates.

# Technology

- TypeScript

## Frontend

- Vue
- Tailwind CSS
- Vite and Vite unit testing
- Playwright

## Backend

- Relational database (implementer's choice)
- Node.js

# Features

- **Data ingestion after deployment.** Accepts PDF, Excel spreadsheet or unformatted JSON.
  - All input is treated as unformatted. If cleanup cannot be automated, the site refers the user to an AI tool to perform it.
- **Home page.** A full country overview with a US state map. Highlighting a state shows an overview that includes the number of codes, the types of codes and any other important information.
- **Comparison by type.**
  - The user selects a code type and a state, and the site lists the codes with number and name. The user can select as many states as they like to compare.
  - The law specifies some code types, but states use more types than the law lists. Ingestion makes a best attempt at matching codes to types. An administrator can remap the types where the automatic match is wrong.
- **Code search.**
  - The user can search by code number or name, and filter by state, to find a specific code. Selecting a code shows all the states confirmed to use it.
  - The user can also see whether a state has a "like" code of a different code type.
- **Admin.**
  - A protected admin panel, ideally signed into with a Google account (a separate account can be created if needed).
  - Ingestion and type mapping are behind the admin panel.
  - The admin panel also provides a way to back up the database manually to the administrator's computer.

# Federal law and court rulings

Public law and guidance. Moved here on 2026-12-19 from the state sources doc, which left the
repo with the other notes about the deployment's data.

- **H.R.1, Public Law 119-21, §71119** (enrolled text:
  https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm): adds the
  community engagement requirement as Social Security Act §1902(xx). The medically frail
  exclusion is §1902(xx)(9)(A)(ii)(V), "medically frail or otherwise has special medical needs
  (as defined by the Secretary)", including clauses (aa)–(ee); verbatim in
  `packages/shared/src/categories.ts` (checked 2026-11-01). "As defined by the Secretary" is
  what the CMS IFR filled in, and the part *Massachusetts v. Oz* vacated.
  - Who it covers, §1902(xx)(9)(A)(i) (checked in the enrolled text, 2026-12-19): an
    "applicable individual" is one "(I) who is eligible to enroll (or is enrolled) under the
    State plan under subsection (a)(10)(A)(i)(VIII)" (the expansion group), or "(II) who—(aa) is
    otherwise eligible to enroll (or is enrolled) under a waiver of such plan that provides
    coverage that is equivalent to minimum essential coverage (as described in section
    5000A(f)(1)(A) of the Internal Revenue Code of 1986 and as determined in accordance with
    standards prescribed by the Secretary in regulations); and (bb) has attained the age of 19
    and is under 65 years of age, is not pregnant, is not entitled to, or enrolled for, benefits
    under part A of title XVIII, or enrolled for benefits under part B of title XVIII, and is not
    otherwise eligible to enroll under such plan." So a state without full expansion that covers
    some adults through such a waiver (a partial expansion) can be subject to the requirement,
    and needs a list. The site's three-value setting (`full`, `partial`, `none`) follows this.
- **CMS IFR**, 91 FR 33348 (2026-06-03): states must keep an auditable condition list,
  revise it regularly, and track changes.
  https://www.federalregister.gov/documents/2026/06/03/2026-11094/medicaid-program-community-engagement-requirement-for-certain-individuals
- **CMS "Implementing Medical Frailty" deck** (released 2026-09-08): an optional three-tier
  model (1 = a code alone qualifies; 2 = a diagnosis plus utilization/pharmacy/DME/other data;
  3 = manual review). It encourages states to label tiers on their lists. Z codes alone
  should not qualify.
  https://www.medicaid.gov/resources-for-states/working-families-tax-cut-legislation/community-engagement/ImplementingMedicalFrailtyDeck.pdf
- ***Massachusetts v. Oz*, D. Mass. No. 1:26-cv-12962-RGS, Dkt. 147, 2026-10-29** (Judge
  Stearns, summary judgment). Opinion:
  https://hpmmatters.publichealth.gwu.edu/sites/g/files/zaxdzs6671/files/2026-10/MSJ%20Decision%20(Mass%20v.%20Oz)%20(1).pdf
  - Vacated the IFR's extra requirement (42 CFR 435.554(c)(5)(i)) that a condition must
    "significantly impair[] the individual's ability to comply with the community engagement
    requirement", on top of the five statutory categories. Permanent injunction; a 6-month
    enforcement stay for the 26 plaintiffs (25 states + DC).
  - **The opinion never mentions tiers** (checked: zero hits for "tier"). It does not strike
    down any state's code list, tiers or combination rules. Its effect on tiers is indirect:
    CMS's tier model existed to show the now-vacated "ability to comply" element, so states
    may loosen combination rules.
  - Secondary sources say the vacatur applies nationwide (not confirmed from the opinion).
    No appeal found as of 2026-11-01; the appeal window runs to about 2026-12-28. Re-check then.
  - Related: *Taylor v. Kennedy*, D. Md. No. 1:26-cv-03705 (filed 2026-09-18), pending.
- CMS ICD-10-CM code files (public domain): https://www.cms.gov/medicare/coding-billing/icd-10-codes
- CMS HCPCS Level II quarterly files (public domain):
  https://www.cms.gov/medicare/coding-billing/healthcare-common-procedure-system/quarterly-update
