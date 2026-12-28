DROP INDEX `client_email_unique`;--> statement-breakpoint
DROP INDEX `client_phone_unique`;--> statement-breakpoint
CREATE UNIQUE INDEX `client_phone_name_unique` ON `client` (`phone`,`fullName`);--> statement-breakpoint
CREATE UNIQUE INDEX `client_email_name_unique` ON `client` (`email`,`fullName`);