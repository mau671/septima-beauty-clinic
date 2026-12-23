CREATE TABLE `rateLimit` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`count` integer NOT NULL,
	`lastRequest` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rateLimit_key_unique` ON `rateLimit` (`key`);--> statement-breakpoint
CREATE TABLE `role` (
	`slug` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`description` text,
	`rank` integer DEFAULT 0 NOT NULL,
	`isDefault` integer DEFAULT false NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rolePermission` (
	`roleSlug` text NOT NULL,
	`resource` text NOT NULL,
	`action` text NOT NULL,
	PRIMARY KEY(`roleSlug`, `resource`, `action`),
	FOREIGN KEY (`roleSlug`) REFERENCES `role`(`slug`) ON UPDATE no action ON DELETE cascade
);
