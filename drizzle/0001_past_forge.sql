ALTER TABLE `audit_events` ADD `actor_id` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `actor_email` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `actor_role` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `module` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `event` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `entity_type` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `entity_id` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `entity_name` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `outcome` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `route` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `request_id` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `source` text;--> statement-breakpoint
ALTER TABLE `audit_events` ADD `payload` text;--> statement-breakpoint
CREATE INDEX `audit_date_idx` ON `audit_events` (`date`);--> statement-breakpoint
CREATE INDEX `audit_actor_date_idx` ON `audit_events` (`actor_id`,`date`);--> statement-breakpoint
CREATE INDEX `audit_module_event_idx` ON `audit_events` (`module`,`event`);--> statement-breakpoint
CREATE INDEX `audit_request_idx` ON `audit_events` (`request_id`);