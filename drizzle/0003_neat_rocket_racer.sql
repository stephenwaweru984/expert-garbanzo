CREATE TABLE `dispatch_events` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`actor` text NOT NULL,
	`action` text NOT NULL,
	`data` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `dispatch_events_job_created` ON `dispatch_events` (`job_id`,`created`,`id`);--> statement-breakpoint
CREATE TABLE `dispatch_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`customer` text NOT NULL,
	`status` text NOT NULL,
	`data` text NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`operation` text NOT NULL,
	`created` text NOT NULL,
	`updated` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `dispatch_jobs_customer_created` ON `dispatch_jobs` (`customer`,`created`,`id`);--> statement-breakpoint
CREATE INDEX `dispatch_jobs_status_created` ON `dispatch_jobs` (`status`,`created`,`id`);--> statement-breakpoint
CREATE TABLE `dispatch_offers` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`operator` text NOT NULL,
	`vehicle_id` text NOT NULL,
	`status` text NOT NULL,
	`data` text NOT NULL,
	`sent` text NOT NULL,
	`expires` text NOT NULL,
	`responded` text,
	`response_ms` integer
);
--> statement-breakpoint
CREATE INDEX `dispatch_offers_operator_sent` ON `dispatch_offers` (`operator`,`sent`,`id`);--> statement-breakpoint
CREATE INDEX `dispatch_offers_job_status` ON `dispatch_offers` (`job_id`,`status`);--> statement-breakpoint
CREATE INDEX `dispatch_offers_status_expires` ON `dispatch_offers` (`status`,`expires`);