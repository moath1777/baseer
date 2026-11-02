ALTER TABLE `audit_events` ADD `sequence` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `audit_sequence_idx` ON `audit_events` (`sequence`);