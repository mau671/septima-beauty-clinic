CREATE TABLE `supplier` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`nameKey` text NOT NULL,
	`phone` text,
	`email` text,
	`notes` text,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `supplier_nameKey_unique` ON `supplier` (`nameKey`);--> statement-breakpoint
ALTER TABLE `supply` ADD `brand` text;--> statement-breakpoint
ALTER TABLE `supply` ADD `supplierId` text REFERENCES supplier(id);