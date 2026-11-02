CREATE INDEX `audit_event_actor_date_idx` ON `audit_events` (`event`,`actor_id`,`date`);--> statement-breakpoint
CREATE INDEX `audit_entity_date_idx` ON `audit_events` (`entity_type`,`entity_id`,`date`);--> statement-breakpoint
CREATE INDEX `audit_outcome_date_idx` ON `audit_events` (`outcome`,`date`);