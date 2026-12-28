CREATE TABLE `serviceSupply` (
	`serviceId` text NOT NULL,
	`supplyId` text NOT NULL,
	`quantity` integer NOT NULL,
	PRIMARY KEY(`serviceId`, `supplyId`),
	FOREIGN KEY (`serviceId`) REFERENCES `service`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`supplyId`) REFERENCES `supply`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `supply` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`nameKey` text NOT NULL,
	`unit` text NOT NULL,
	`stock` integer NOT NULL,
	`minStock` integer NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	CONSTRAINT "supply_stock_not_negative" CHECK("supply"."stock" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `supply_nameKey_unique` ON `supply` (`nameKey`);--> statement-breakpoint
CREATE TABLE `supplyMovement` (
	`id` text PRIMARY KEY NOT NULL,
	`supplyId` text NOT NULL,
	`kind` text NOT NULL,
	`quantity` integer NOT NULL,
	`stockAfter` integer NOT NULL,
	`note` text,
	`occurredOn` text NOT NULL,
	`userId` text,
	`userName` text NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`supplyId`) REFERENCES `supply`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `supplyMovement_supply_date` ON `supplyMovement` (`supplyId`,`createdAt`);