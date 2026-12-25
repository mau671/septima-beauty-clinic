ALTER TABLE `client` ADD `consentAt` integer;--> statement-breakpoint
ALTER TABLE `client` ADD `anonymizedAt` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `client_email_unique` ON `client` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `client_phone_unique` ON `client` (`phone`);