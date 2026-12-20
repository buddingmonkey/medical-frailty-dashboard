-- Hand-written (drizzle-kit generated a rebuild of `states`, which would copy 1/0 into the text
-- column). `states.medicaid_expansion` changes from a boolean to `full` | `partial` | `none`.
-- Add the text column, copy each stored value (true -> full, false -> none), drop the boolean
-- (no index, view, trigger or constraint names it) and give the new column the old name.
ALTER TABLE `states` ADD `medicaid_expansion_level` text DEFAULT 'full' NOT NULL;--> statement-breakpoint
UPDATE `states` SET `medicaid_expansion_level` = CASE WHEN `medicaid_expansion` = 1 THEN 'full' ELSE 'none' END;--> statement-breakpoint
ALTER TABLE `states` DROP COLUMN `medicaid_expansion`;--> statement-breakpoint
ALTER TABLE `states` RENAME COLUMN `medicaid_expansion_level` TO `medicaid_expansion`;
