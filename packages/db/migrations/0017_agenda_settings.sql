CREATE TABLE `agendaSettings` (
	`id` text PRIMARY KEY NOT NULL,
	`slotMinutes` integer DEFAULT 15 NOT NULL,
	`minLeadMinutes` integer DEFAULT 30 NOT NULL,
	`updatedAt` integer NOT NULL
);
