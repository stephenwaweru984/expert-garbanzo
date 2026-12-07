CREATE TABLE `allocations` (
	`vehicle_day` text PRIMARY KEY NOT NULL,
	`staff_day` text,
	`owner` text NOT NULL,
	`date` text NOT NULL,
	`reference` text NOT NULL,
	`vehicle_id` text NOT NULL,
	`reason` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `allocations_staff_day_unique` ON `allocations` (`staff_day`);