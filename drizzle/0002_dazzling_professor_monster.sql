CREATE INDEX `allocations_owner_date` ON `allocations` (`owner`,`date`);--> statement-breakpoint
CREATE INDEX `allocations_vehicle_date` ON `allocations` (`vehicle_id`,`date`);--> statement-breakpoint
CREATE INDEX `allocations_reference_owner` ON `allocations` (`reference`,`owner`);--> statement-breakpoint
CREATE INDEX `records_owner_created` ON `records` (`owner`,`created`,`id`);--> statement-breakpoint
CREATE INDEX `records_owner_kind` ON `records` (`owner`,`kind`);--> statement-breakpoint
CREATE INDEX `records_kind_status_created` ON `records` (`kind`,`status`,`created`,`id`);--> statement-breakpoint
CREATE INDEX `records_created` ON `records` (`created`,`id`);