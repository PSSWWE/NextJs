-- Widen AppSetting.value so JSON configs (carrier integrations, permissions, branding, etc.) are never truncated at 191 chars.
ALTER TABLE `AppSetting` MODIFY COLUMN `value` LONGTEXT NOT NULL;
