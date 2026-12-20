# Adding or updating a state's code list

For admins, and for an AI assistant helping one. Written from loading the first seed lists on
2026-11-02 (`docs/devlog/2026-11-02-m2-step11-seed-run.md`). Nothing is public until you
publish in step 6, and every step before it can be undone.

Notes about a particular state's files (quirks, hand fixes, category choices) belong in the
deployment's private notes, not in this repo.

## Before you start

- Find the state's **official** list: a PDF, Excel or CSV from the state Medicaid agency's site.
  Note its address and the date printed on it. Read the deployment's private notes for that
  state; add a section if it is new.
- Check how the state says a code qualifies: alone, only with another code, or as supporting
  evidence. Write down what the state says and where. If it says nothing, the answer is "State
  doesn't say". **Do not guess**; mark anything you deduced as "Inferred by us". The legal team
  reviews this wording.

## 1. Store the file (Admin → Source files)

Choose the state, pick the file, and fill in the title, the state's URL for the file, and the
date on the document. These become the citation on the public page. The page warns you if
the same file is already stored.

**Fixing the title, URL or date later.** If a stored file is missing its URL or date,
or has a typo, choose the state on Admin → Source files and click **Edit details** on that file.
The URL must start with `https://`; the date cannot be in the future; leave either blank if
the state gives none. Saving never changes the stored file. Every change goes in the audit log
with the old and new values, and if the file is part of a published version, the public pages
show the new citation right away.

## 2. Read and map it (Admin → Read and map)

1. Choose the state and the same file. A PDF can take a few seconds. The file is read in your
   browser and not stored here; a draft cites only a file stored on Source files.
   To fix a page the reader gets wrong, copy its cells from a spreadsheet into **Paste a
   table** instead, header row first. Give it a **Part name** that says where it came from
   (for example "Page 321 (CPT/HCPCS)"); left empty, the part is called "Pasted table". Sending
   another paste with the same part name for the same source file replaces its rows, so give
   each paste its own name.
2. If the file has several tables (for example diagnoses, then a CPT/HCPCS page) or sheets, the
   **Table** list shows them. Each Excel sheet, and each PDF table with its own header, is its
   own table. Map and send each one; they go to the same draft, and sending a table again
   replaces only its rows.
3. **Columns:** check what each column "means". The guess is usually right; fix it where two
   columns share a name (for example two "Category" columns, the first of them the tier). A
   column that names one of the five federal categories per code (such as "Federal category") is **Federal category
   (the state's own)**, not Category. In an **Included (Yes/No)** column, No, N, False, 0 or
   Excluded marks a row excluded: it is stored but never shown as a frail code.
4. **Does a code qualify on its own?** One value for the whole file, or per value of a column
   (for example a 0/1/2 "Code Designation" column, or the tier). Pick "The state says so" or
   "Inferred by us" honestly.
5. **Category for every row** and **Tier for every row** appear when the file has no such column.
   Use them when a state publishes each tier as its own file ("Attachment A" for one,
   "Attachment B" for the other).
6. Click **Save column profile**: the next file with the same headers maps itself.
7. **PDF wrapped lines:** look at the first mapped rows. If a description sits next to the wrong
   code, change "Wrapped lines". The PDF is read again, so the column roles and review edits
   start over.

## 3. Review the rows

The review table shows what needs you first.

- **Cannot be read**: fix the code (Edit) or Drop the row. A range cut off in the state's own
  PDF (`L89.500-L89`): drop it or type the full range if you know it from the state.
- **Whole category or this code only?** for bare 3-character codes (`F20`). We read them as the
  whole category unless the state's wording says otherwise; check it.
- **ICD-10-CM or HCPCS?** for codes written without dots. The CMS lists settle most
  of them; for the rest, filter and use "Code system for the rows shown".
- **Not in the CMS lists**: worth a look. Pharmacy codes such as `H2G` may be drug classes:
  filter "Not in the CMS lists" plus each "… / Pharmacy" category, then set "Drug class".
  Outdated codes (`T40.4X1A`) are the state's; keep them as published.
- **NDCs that lost their leading zeros** (a spreadsheet stored `00054017713` as `54017713`):
  show them, set their code system to NDC if the file did not, and click **Pad N NDCs to 11
  digits**. Check a few against the source first: the button cannot tell a lost zero from a
  short code.
- **A category that names the federal categories** (for example "Serious or Complex
  Medical Condition / Physical/IDD"): **Use the category as the state's federal category**
  copies it into each row's federal category cell, so a row keeps every category the state
  named. The button counts only rows whose category is made of federal categories.
- **Rows that are not codes at all** (modifier codes, a page the PDF reader
  got wrong): filter or search for them, then click **Drop the N rows shown**. It drops every
  row the filters and search list, on every page of the table, not just the page you see. To
  undo it, show **Dropped** and click **Restore** on each row you want back.
- The review fixes some cells by itself, with a note: a code with a dot in a row labelled HCPCS
  or CPT reads as ICD-10-CM, and a cell that holds a code and its description (`R63.4
  Abnormal weight loss`, `A86 – Viral encephalitis`) or a stray dash (`0912 -`) is split.
- When everything is answered, **Accept flags for all shown** for the rest you checked.

## 4. Send to a draft

The panel finds the stored file by its contents. Choose **New draft**, or the open draft when
this is the second file or table of the same list. Sending the same table again replaces it.

## 5. Read the checks (the draft page)

- **Blocks publishing**: fix it first (too many unreadable rows, an upload that stopped).
- **Needs the state code typed**: stop and read. "The file names NE, but this draft is for MT"
  or "44% of codes are gone" usually means the wrong file: loading one state's file as another
  state's produces exactly these two.
- **Needs a confirmation**: unknown codes, missing categories, open flags. Read each one.
- Download the diff (CSV) if you want to check the changes offline.

## 6. Publish

Tick each confirmation, type the state code where asked, and publish. The previous list is
backed up and stays one click away under **Versions → Restore**.

After a large list, the page may say **Updating coverage…**: the database was busy, so the page
brings this state's coverage up to date itself. Keep the page open until it says **Coverage is
up to date.** Only if it shows "Saved. Coverage could not be updated" do you press **Rebuild
coverage** on Admin → Unified categories.

## Fixing a mistake in a published list

When the published list is wrong in a way you can describe by its rows (for example, every
"Y" on one sheet was read as "Enough by itself"), you do not need the file again.

1. Open **Versions**, choose the state, and click **Copy v2 to a new draft** (the number is the
   version's) on the public version. The new draft opens with every row as published.
2. In **Edit entries**, narrow the rows with the menus: **Sheet**, **Category**, **Code
   system**, **Qualification** and **Source value** (the value the state wrote in its
   qualification column, shown only when the file had one). Each option shows how many rows
   it has, and the line under the menus says how many rows match.
3. Under **Change the rows shown**, choose what to **Change** (Qualification, Qualification
   basis, Code system, Category, Tier, or Drop the rows) and the **New value**, then click
   **Preview the change**. The preview says how many rows will change; for a code system it
   also says how many codes do not fit and stay unchanged. Click **Apply to N rows**.
4. To fix or remove one row, click its **Edit** or **Drop** button in the table.
5. The checks run again by themselves after each change. The diff lists each changed code, for
   example under **Qualification changed**. Publish as usual (steps 5 and 6).

Example (a DX Codes sheet whose Y/N column was read the wrong way round): **Sheet** = DX Codes,
**Source value** = Y, **Change** = Qualification, **New value** = Needs another code or
documentation, preview, apply. Then **Source value** = N, **New value** = Enough by itself,
preview, apply.

## 7. Map to comparison categories (Admin → Mappings)

Choose the state. Each of its categories needs one or more comparison categories (called
"unified categories" in the admin pages). The page suggests them from the CCSR groups (AHRQ's grouping of diagnosis codes) of the
state's diagnosis codes. Check the suggestion, save, and approve. Until a category is approved,
the public state page shows it as "Not yet reviewed". The launch gate (Admin → Launch
readiness) needs at least 2 states whose every category is approved and shows "Reviewed". A
code in no unified category shows "Reviewed" only after its federal category is confirmed on
Federal categories or set by a chapter override.

Not sure what a field means? Some fields have a short hint under them, others a small (i)
button beside the label (hover, focus or tap it). This guide has the full rules.

## 8. Check the federal categories (Admin → Federal categories)

**How a code gets its federal category**, first match wins (`docs/data-model.md`):

1. The state's own federal category for the code (a column in its file).
2. The federal parent of each unified (comparison) category it is placed in.
3. A chapter override.
4. A confirmed suggestion by code.
5. A mapping of its state category set by hand.
6. An unconfirmed suggestion by code, then the guessed mapping of its state category.

A code's federal category follows its comparison categories. The mapping here is the fallback
for codes in no comparison category. When you publish, the site guesses a federal category from
the name of each new state category. The public pages use these guesses right away, marked
"Not yet reviewed". Read each guess, then click **Confirm**, or **Confirm all guesses** after
reading them all. For a list without categories, map "(no category)" and use
**chapter overrides**. A change that moves published codes shows a preview first.

**Suggestions by code.** When another state's list names a federal category for each code
(some states' lists do), publishing also suggests one for each ICD-10-CM code of the new list: the same
code's, else the most common one for codes with the same first three characters, else (rarely)
the chapter's. A suggestion wins over a guessed mapping, not over a confirmed one, and shows
publicly as "Not yet reviewed (suggested from <state>'s list)". The Entries column says how many
codes follow suggestions; click **Confirm suggestions** on a row, or **Confirm all guesses**.
After that state's list changes, press **Re-run automatic suggestions** for each other state: it
shows how many codes gain, change or lose a suggestion before you save. It never changes
confirmed suggestions or anything you set by hand.

## Medicaid expansion (Admin → Versions)

Choose the state on **Versions**. Under **… : Medicaid expansion**, every state starts at
**Full expansion**. Pick another choice, then press **Save**:

- **No expansion**, for a state that has not adopted expansion. Public pages then show "No
  Medicaid expansion" for the state (the tooltip says why it needs no list), and the maps draw it
  hatched grey. If such a state publishes a list anyway, add it as usual: the list shows like any
  other, with a note that it is from the state's own program.
- **Partial expansion (waiver)**, for a state that covers some adults through a Medicaid waiver
  instead of full expansion. The work requirement can apply to them, so the state needs a list
  like any other: it keeps the usual map colours and "No list yet", with a "Partial Medicaid
  expansion" marker.


## If a file will not read

Use **Get help from an AI assistant** on the Read and map page (it opens by itself when a file
will not read): copy each part's prompt into an AI assistant, paste its JSON answer back, and
review the rows as above. Tested on two seed PDFs: the answers matched the PDF reader code for
code.

- A long file is split into **parts** small enough for one answer. Each answer becomes its own
  table, mapped, reviewed and sent on its own.
- Text around the JSON, such as code fences, is ignored. An answer that does not match the
  prompt's format is refused, with the reason.
- **Ask Claude** sends a part straight to Claude. It needs an Anthropic API key on the server, and
  each use costs money; ask the project lead.

## Backups and restore (Admin → Backup and restore)

**What a backup holds:** every state's lists and versions, the source details (not the files),
column profiles, mappings, unified categories, condition groups, watch dates and the audit log.
It leaves out the reference code lists (ICD-10-CM, HCPCS, CCSR), which a developer loads again,
and the coverage tables, which Rebuild coverage recreates. A saved backup also records where each
source file is stored, so a developer who rebuilds the database can find the files. Every backup
holds admin email addresses, so keep backups private.

**Maintenance** runs every Sunday at 07:00 UTC, or on **Run maintenance now**. It saves a backup,
removes backups beyond the numbers kept, deletes open drafts idle for 30 days (with their source
files when no other version uses them) and empties drafts discarded over 30 days ago. Published
and earlier versions are never touched. A run deletes at most 20 drafts; the rest wait for the
next run. A new backup replaces any earlier one from the same day (UTC).

**Restoring** takes a `.zip` (Download backup, or a saved backup) or a `.json` backup saved before
a publish (a developer can fetch these). The chosen version becomes a new draft: open it, read
its checks and publish as usual. A source this site still has (same SHA-256) is reused; otherwise
its title, link and date come back without the file, marked "restored from backup, file not
available". **Also replace mappings** is the exception: it applies at once, before publishing.

## Watch dates (Admin → Watch dates)

Items are grouped as Overdue, Due within 14 days, Later or No date yet, by your computer's date;
overdue and due-soon items show in the banner on every admin page. Closing a repeating item opens
the next one, due that many days after the old due date, or after the close date if that has
passed or there was none (UTC).

## Asking an AI coding assistant to help

```
Read CLAUDE.md, docs/status.md and docs/add-state-source.md.
I want to add <state>'s list from <URL>. Profile the file first (columns, code shapes, how the
state says codes qualify) and give me notes for the deployment's private notes (not the repo). Tell me anything the admin
screens cannot handle before changing code.
```
