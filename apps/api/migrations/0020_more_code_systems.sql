-- Five more code systems (project lead, 2026-12-16, for the NC, UT, MN and NV lists): `snomed`
-- (SNOMED CT), `loinc` (LOINC), `pos` (place of service), `tob` (type of bill) and `medid` (First
-- Databank MedID). ICD-10-PCS (`icd10pcs`) was already allowed. The code_system CHECKs on entries,
-- condition_members and system_mappings gain the five. SQLite cannot change a CHECK in place, so
-- the three tables are rebuilt, statement for statement as in 0019 (only the copy tables' names
-- and the CHECK lists differ). drizzle-kit wrote the snapshot; its SQL (which drops the FTS
-- triggers, the 0016 CHECK and the cascaded child rows) was replaced by hand. Production holds the
-- real lists, so read this before changing it.
--
-- Foreign keys. D1 enforces them in every migration, and `PRAGMA foreign_keys=OFF` has no effect
-- there. `PRAGMA defer_foreign_keys = on` only defers the checks, and dropping a parent table
-- still runs ON DELETE CASCADE (https://developers.cloudflare.com/d1/sql-api/foreign-keys/). So:
--   * entry_unified and entry_federal_suggestions (both ON DELETE CASCADE to entries) are copied
--     to plain tables first and put back after the rename, with the same entry ids.
--   * Nothing references condition_members or system_mappings.
-- The whole file runs as one D1 transaction: if any statement fails, nothing changes.
--
-- Also kept by hand (drizzle-kit drops them): the state_federal_categories column CHECK from
-- 0016, the three entries_fts triggers from 0001, and the AUTOINCREMENT counters.
-- apps/api/src/db/migration-0020.test.ts applies 0000-0019, fills every table, applies this file
-- and checks that every row of every table survives unchanged.
PRAGMA defer_foreign_keys = on;--> statement-breakpoint
CREATE TABLE `__csys_entry_unified` AS
	SELECT `entry_id`, `unified_id`, `basis`, `reviewed` FROM `entry_unified`;--> statement-breakpoint
CREATE TABLE `__csys_entry_federal_suggestions` AS
	SELECT `entry_id`, `federal_category`, `level`, `reference_state_id`, `reviewed`, `reviewed_by`, `reviewed_at`
	FROM `entry_federal_suggestions`;--> statement-breakpoint
CREATE TABLE `__csys_sequence` AS
	SELECT `name`, `seq` FROM `sqlite_sequence` WHERE `name` IN ('entries', 'condition_members');--> statement-breakpoint
CREATE TABLE `__new_condition_members` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`group_id` integer NOT NULL,
	`code_system` text NOT NULL,
	`match_kind` text NOT NULL,
	`code_norm` text NOT NULL,
	`range_end_norm` text,
	FOREIGN KEY (`group_id`) REFERENCES `condition_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "condition_members_code_system_check" CHECK("code_system" IN ('icd10cm', 'icd10pcs', 'cpt', 'hcpcs', 'ndc', 'revenue', 'drug_class', 'drg', 'snomed', 'loinc', 'pos', 'tob', 'medid', 'other')),
	CONSTRAINT "condition_members_match_kind_check" CHECK("match_kind" IN ('exact', 'prefix', 'range')),
	CONSTRAINT "condition_members_range_end_check" CHECK(("match_kind" = 'range') = ("range_end_norm" IS NOT NULL))
);
--> statement-breakpoint
INSERT INTO `__new_condition_members`("id", "group_id", "code_system", "match_kind", "code_norm", "range_end_norm") SELECT "id", "group_id", "code_system", "match_kind", "code_norm", "range_end_norm" FROM `condition_members`;--> statement-breakpoint
DROP TABLE `condition_members`;--> statement-breakpoint
ALTER TABLE `__new_condition_members` RENAME TO `condition_members`;--> statement-breakpoint
CREATE INDEX `condition_members_group_idx` ON `condition_members` (`group_id`);--> statement-breakpoint
CREATE INDEX `condition_members_code_idx` ON `condition_members` (`code_system`,`code_norm`);--> statement-breakpoint
CREATE TABLE `__new_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`version_id` integer NOT NULL,
	`code_system` text NOT NULL,
	`raw_code` text NOT NULL,
	`code_norm` text NOT NULL,
	`match_kind` text DEFAULT 'exact' NOT NULL,
	`range_end_norm` text,
	`includes_children` integer,
	`description_published` text,
	`state_category` text NOT NULL,
	`state_subcategory` text DEFAULT '' NOT NULL,
	`tier` text,
	`attributes_json` text,
	`qualification` text DEFAULT 'unknown' NOT NULL,
	`qualification_basis` text DEFAULT 'published' NOT NULL,
	`source_document_id` integer NOT NULL,
	`source_locator` text,
	`source_part` text DEFAULT '' NOT NULL,
	`state_federal_categories` text
	  CONSTRAINT `entries_state_federal_categories_check` CHECK (
	    `state_federal_categories` IS NULL OR replace(replace(replace(replace(replace(
	      ',' || `state_federal_categories` || ',',
	      ',blind_or_disabled,', ','),
	      ',sud,', ','),
	      ',disabling_mental_disorder,', ','),
	      ',physical_idd_adl,', ','),
	      ',serious_complex_medical,', ',') = ','
	  ),
	FOREIGN KEY (`version_id`) REFERENCES `dataset_versions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_document_id`) REFERENCES `source_documents`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "entries_code_system_check" CHECK("code_system" IN ('icd10cm', 'icd10pcs', 'cpt', 'hcpcs', 'ndc', 'revenue', 'drug_class', 'drg', 'snomed', 'loinc', 'pos', 'tob', 'medid', 'other')),
	CONSTRAINT "entries_match_kind_check" CHECK("match_kind" IN ('exact', 'prefix', 'range')),
	CONSTRAINT "entries_range_end_check" CHECK(("match_kind" = 'range') = ("range_end_norm" IS NOT NULL)),
	CONSTRAINT "entries_includes_children_check" CHECK("includes_children" IN (0, 1)),
	CONSTRAINT "entries_qualification_check" CHECK("qualification" IN ('standalone', 'needs_support', 'supporting_only', 'unknown')),
	CONSTRAINT "entries_qualification_basis_check" CHECK("qualification_basis" IN ('published', 'inferred'))
);
--> statement-breakpoint
INSERT INTO `__new_entries`("id", "version_id", "code_system", "raw_code", "code_norm", "match_kind", "range_end_norm", "includes_children", "description_published", "state_category", "state_subcategory", "tier", "attributes_json", "qualification", "qualification_basis", "source_document_id", "source_locator", "source_part", "state_federal_categories") SELECT "id", "version_id", "code_system", "raw_code", "code_norm", "match_kind", "range_end_norm", "includes_children", "description_published", "state_category", "state_subcategory", "tier", "attributes_json", "qualification", "qualification_basis", "source_document_id", "source_locator", "source_part", "state_federal_categories" FROM `entries`;--> statement-breakpoint
DROP TABLE `entries`;--> statement-breakpoint
ALTER TABLE `__new_entries` RENAME TO `entries`;--> statement-breakpoint
CREATE INDEX `entries_version_code_idx` ON `entries` (`version_id`,`code_norm`);--> statement-breakpoint
CREATE INDEX `entries_code_idx` ON `entries` (`code_norm`);--> statement-breakpoint
CREATE INDEX `entries_version_category_idx` ON `entries` (`version_id`,`state_category`,`state_subcategory`);--> statement-breakpoint
CREATE TRIGGER `entries_fts_after_insert` AFTER INSERT ON `entries` BEGIN
	INSERT INTO entries_fts (rowid, code_norm, raw_code, description_published)
	VALUES (new.id, new.code_norm, new.raw_code, new.description_published);
END;--> statement-breakpoint
CREATE TRIGGER `entries_fts_after_delete` AFTER DELETE ON `entries` BEGIN
	INSERT INTO entries_fts (entries_fts, rowid, code_norm, raw_code, description_published)
	VALUES ('delete', old.id, old.code_norm, old.raw_code, old.description_published);
END;--> statement-breakpoint
CREATE TRIGGER `entries_fts_after_update` AFTER UPDATE OF code_norm, raw_code, description_published ON `entries` BEGIN
	INSERT INTO entries_fts (entries_fts, rowid, code_norm, raw_code, description_published)
	VALUES ('delete', old.id, old.code_norm, old.raw_code, old.description_published);
	INSERT INTO entries_fts (rowid, code_norm, raw_code, description_published)
	VALUES (new.id, new.code_norm, new.raw_code, new.description_published);
END;--> statement-breakpoint
-- Put back the rows the DROP cascaded away. DELETE first, so this also works where foreign keys
-- are off and nothing was cascaded.
DELETE FROM `entry_unified`;--> statement-breakpoint
INSERT INTO `entry_unified` (`entry_id`, `unified_id`, `basis`, `reviewed`)
	SELECT `entry_id`, `unified_id`, `basis`, `reviewed` FROM `__csys_entry_unified`;--> statement-breakpoint
DELETE FROM `entry_federal_suggestions`;--> statement-breakpoint
INSERT INTO `entry_federal_suggestions` (`entry_id`, `federal_category`, `level`, `reference_state_id`, `reviewed`, `reviewed_by`, `reviewed_at`)
	SELECT `entry_id`, `federal_category`, `level`, `reference_state_id`, `reviewed`, `reviewed_by`, `reviewed_at`
	FROM `__csys_entry_federal_suggestions`;--> statement-breakpoint
-- The copies set each counter to the highest id still present; put back the old, higher value.
DELETE FROM `sqlite_sequence` WHERE `name` IN (SELECT `name` FROM `__csys_sequence`);--> statement-breakpoint
INSERT INTO `sqlite_sequence` (`name`, `seq`) SELECT `name`, `seq` FROM `__csys_sequence`;--> statement-breakpoint
DROP TABLE `__csys_entry_unified`;--> statement-breakpoint
DROP TABLE `__csys_entry_federal_suggestions`;--> statement-breakpoint
DROP TABLE `__csys_sequence`;--> statement-breakpoint
CREATE TABLE `__new_system_mappings` (
	`state_id` text NOT NULL,
	`code_system` text NOT NULL,
	`federal_category` text NOT NULL,
	`mapped_by` text NOT NULL,
	`mapped_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	PRIMARY KEY(`state_id`, `code_system`),
	FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "system_mappings_code_system_check" CHECK("code_system" IN ('icd10pcs', 'cpt', 'hcpcs', 'ndc', 'revenue', 'drug_class', 'drg', 'snomed', 'loinc', 'pos', 'tob', 'medid', 'other')),
	CONSTRAINT "system_mappings_federal_check" CHECK("federal_category" IN ('blind_or_disabled', 'sud', 'disabling_mental_disorder', 'physical_idd_adl', 'serious_complex_medical', 'state_specific'))
);
--> statement-breakpoint
INSERT INTO `__new_system_mappings`("state_id", "code_system", "federal_category", "mapped_by", "mapped_at") SELECT "state_id", "code_system", "federal_category", "mapped_by", "mapped_at" FROM `system_mappings`;--> statement-breakpoint
DROP TABLE `system_mappings`;--> statement-breakpoint
ALTER TABLE `__new_system_mappings` RENAME TO `system_mappings`;
