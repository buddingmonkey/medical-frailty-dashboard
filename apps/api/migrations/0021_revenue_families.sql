-- Revenue code families (MN). A revenue code written with three digits and its leading zero
-- (`065`) means the family 065X, 0650-0659. Until now the reader padded it to the code 0065,
-- which does not exist. It now reads the family as the prefix `065` (match_kind 'prefix',
-- shown as `065X`), and validateDraftEntry re-reads every stored row, so the old rows change
-- here too, in every version (published, superseded, draft) so that restore and draft edits
-- stay consistent. UPDATE in place: ids stay, and entry_unified and
-- entry_federal_suggestions keep their rows. Only rows whose raw code is the 3-digit form are
-- touched: `0065` written with four digits, or `65` with two, stays a code. `000`-`009` are not
-- families (the real codes there are 0001 and 0022-0024), so GLOB '00[1-9][0-9]'.
-- Louisiana is excluded: its `054`, `055`, `064`, `065`, `066` are MS-DRGs mislabelled as revenue
-- codes, and the admin switches them to MS-DRG with a draft edit (project lead, 2026-12-16).
-- After this runs, press Rebuild coverage (unified_universe, state_similarity).
UPDATE `entries`
SET `code_norm` = substr(`code_norm`, 2), `match_kind` = 'prefix', `includes_children` = 1
WHERE `code_system` = 'revenue' AND `match_kind` = 'exact'
  AND `code_norm` GLOB '00[1-9][0-9]' AND trim(`raw_code`) = substr(`code_norm`, 2)
  AND `version_id` IN (SELECT `id` FROM `dataset_versions` WHERE `state_id` <> 'LA');
--> statement-breakpoint
-- Ranges: either end may be a family (`065-069`, `065 – 069`, `065-0699`). The raw code's ends
-- are found as the reader finds them: split at the hyphen or dash, spaces dropped.
UPDATE `entries`
SET
  `code_norm` = CASE WHEN r.`start_family` THEN substr(`entries`.`code_norm`, 2)
    ELSE `entries`.`code_norm` END,
  `range_end_norm` = CASE WHEN r.`end_family` THEN substr(`entries`.`range_end_norm`, 2)
    ELSE `entries`.`range_end_norm` END,
  `includes_children` = 1
FROM (
  SELECT
    `id`,
    (`code_norm` GLOB '00[1-9][0-9]' AND `s` = substr(`code_norm`, 2)) AS `start_family`,
    (`range_end_norm` GLOB '00[1-9][0-9]' AND `e` = substr(`range_end_norm`, 2)) AS `end_family`
  FROM (
    SELECT `id`, `code_norm`, `range_end_norm`,
      substr(`t`, 1, instr(`t`, '-') - 1) AS `s`, substr(`t`, instr(`t`, '-') + 1) AS `e`
    FROM (
      SELECT `id`, `code_norm`, `range_end_norm`,
        replace(replace(replace(`raw_code`, ' ', ''), '–', '-'), '—', '-') AS `t`
      FROM `entries`
      WHERE `code_system` = 'revenue' AND `match_kind` = 'range'
        AND `version_id` IN (SELECT `id` FROM `dataset_versions` WHERE `state_id` <> 'LA')
    )
  )
) AS r
WHERE `entries`.`id` = r.`id` AND (r.`start_family` OR r.`end_family`);
