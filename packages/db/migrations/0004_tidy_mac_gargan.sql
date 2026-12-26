CREATE TABLE `serviceProfessional` (
	`serviceId` text NOT NULL,
	`userId` text NOT NULL,
	PRIMARY KEY(`serviceId`, `userId`),
	FOREIGN KEY (`serviceId`) REFERENCES `service`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `service` ADD `category` text;