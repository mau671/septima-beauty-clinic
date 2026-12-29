CREATE TABLE `agendaSlot` (
	`professionalId` text NOT NULL,
	`startsAt` integer NOT NULL,
	`appointmentId` text,
	`exceptionId` text,
	PRIMARY KEY(`professionalId`, `startsAt`),
	FOREIGN KEY (`professionalId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`appointmentId`) REFERENCES `appointment`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`exceptionId`) REFERENCES `calendarException`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `appointment` (
	`id` text PRIMARY KEY NOT NULL,
	`clientId` text NOT NULL,
	`serviceId` text NOT NULL,
	`professionalId` text NOT NULL,
	`startsAt` integer NOT NULL,
	`endsAt` integer NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`notes` text,
	`serviceName` text NOT NULL,
	`durationMinutes` integer NOT NULL,
	`priceCents` integer NOT NULL,
	`userName` text NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`clientId`) REFERENCES `client`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`serviceId`) REFERENCES `service`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`professionalId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "appointment_order" CHECK(startsAt < endsAt)
);
--> statement-breakpoint
CREATE INDEX `appointment_professional` ON `appointment` (`professionalId`,`startsAt`);--> statement-breakpoint
CREATE INDEX `appointment_client` ON `appointment` (`clientId`,`startsAt`);--> statement-breakpoint
CREATE TABLE `calendarException` (
	`id` text PRIMARY KEY NOT NULL,
	`userId` text,
	`kind` text NOT NULL,
	`startsAt` integer NOT NULL,
	`endsAt` integer NOT NULL,
	`reason` text,
	`userName` text NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "calendarException_order" CHECK(startsAt < endsAt)
);
--> statement-breakpoint
CREATE INDEX `calendarException_window` ON `calendarException` (`userId`,`startsAt`);--> statement-breakpoint
CREATE TABLE `openingRange` (
	`id` text PRIMARY KEY NOT NULL,
	`userId` text,
	`weekday` integer NOT NULL,
	`opens` text NOT NULL,
	`closes` text NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "openingRange_order" CHECK(opens < closes)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `openingRange_owner_unique` ON `openingRange` (`userId`,`weekday`,`opens`);--> statement-breakpoint
CREATE UNIQUE INDEX `openingRange_clinic_unique` ON `openingRange` (`weekday`,`opens`) WHERE userId is null;--> statement-breakpoint
CREATE TABLE `payment` (
	`id` text PRIMARY KEY NOT NULL,
	`method` text NOT NULL,
	`reference` text,
	`paidAt` integer NOT NULL,
	`notes` text,
	`takenById` text,
	`takenByName` text NOT NULL,
	`voidedAt` integer,
	`voidedReason` text,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`takenById`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `payment_paid` ON `payment` (`paidAt`);--> statement-breakpoint
CREATE TABLE `paymentLine` (
	`id` text PRIMARY KEY NOT NULL,
	`paymentId` text NOT NULL,
	`appointmentId` text,
	`concept` text,
	`amountCents` integer NOT NULL,
	FOREIGN KEY (`paymentId`) REFERENCES `payment`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`appointmentId`) REFERENCES `appointment`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "paymentLine_amount" CHECK(amountCents > 0)
);
--> statement-breakpoint
CREATE INDEX `paymentLine_payment` ON `paymentLine` (`paymentId`);--> statement-breakpoint
CREATE INDEX `paymentLine_appointment` ON `paymentLine` (`appointmentId`);--> statement-breakpoint
ALTER TABLE `clinic` ADD `slotMinutes` integer DEFAULT 15 NOT NULL;