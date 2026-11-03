CREATE TABLE `workspace_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`revision` integer NOT NULL,
	`created_at` text NOT NULL,
	`reason` text NOT NULL,
	`state` text NOT NULL
);
