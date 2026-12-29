ALTER TABLE `clinic` ADD `name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `clinic` ADD `nameRest` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `clinic` ADD `about` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `clinic` ADD `place` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `clinic` ADD `address` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `clinic` ADD `whatsapp` text;--> statement-breakpoint
ALTER TABLE `clinic` ADD `instagram` text;--> statement-breakpoint
ALTER TABLE `clinic` ADD `minAdvanceMinutes` integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `clinic` ADD `cancelHours` integer DEFAULT 24 NOT NULL;