-- Los datos del centro que estaban escritos en el código, y su permiso, solo para la propietaria.
INSERT OR IGNORE INTO `clinic` (`id`, `slogan`, `mission`, `vision`, `heroPhotos`, `userName`, `updatedAt`)
VALUES ('clinic', 'Tratamiento preventivo y correctivo antiedad.', '', '', '[]', 'Sistema', unixepoch());
--> statement-breakpoint
UPDATE `clinic` SET
	`name` = 'Séptima',
	`nameRest` = 'Beauty Clinic',
	`about` = 'Un espacio donde el bienestar y la belleza se encuentran. Cada experiencia se diseña a la medida, con tecnología estética, terapias térmicas y atención consciente.',
	`place` = 'Los Ángeles, Heredia',
	`address` = '75 m este de la Escuela Cristóbal Colón',
	`instagram` = 'https://www.instagram.com/septima_beauty_clinic';
--> statement-breakpoint
INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `slug`, 'clinic', 'update' FROM `role` WHERE `slug` = 'owner';
