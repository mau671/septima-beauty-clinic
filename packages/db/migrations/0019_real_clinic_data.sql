-- Los datos de la página original de la clínica y de su ficha de Google. Lo que ya se cambió desde la consola se respeta.
UPDATE `clinic` SET `whatsapp` = '50670737961' WHERE `whatsapp` IS NULL;
--> statement-breakpoint
UPDATE `clinic` SET `about` = 'Preserva tu juventud con elegancia y tecnología avanzada.' WHERE `about` = 'Un espacio donde el bienestar y la belleza se encuentran. Cada experiencia se diseña a la medida, con tecnología estética, terapias térmicas y atención consciente.';
--> statement-breakpoint
UPDATE `clinic` SET `mission` = 'Séptima Beauty Clinic es más que un centro de estética; es un refugio donde el bienestar profundo y la verdadera belleza se encuentran.', `missionDoc` = '[{"type":"p","children":[{"text":"Séptima Beauty Clinic es más que un centro de estética; es un refugio donde el bienestar profundo y la verdadera belleza se encuentran."}]}]' WHERE trim(`mission`) = '';
--> statement-breakpoint
UPDATE `clinic` SET `vision` = 'Creemos que cada cuerpo guarda una historia y que cada mente merece un espacio seguro.
Por eso, diseñamos experiencias personalizadas que integran tecnología estética avanzada, terapias térmicas y un enfoque consciente del ser.', `visionDoc` = '[{"type":"p","children":[{"text":"Creemos que cada cuerpo guarda una historia y que cada mente merece un espacio seguro."}]},{"type":"p","children":[{"text":"Por eso, diseñamos experiencias personalizadas que integran tecnología estética avanzada, terapias térmicas y un enfoque consciente del ser."}]}]' WHERE trim(`vision`) = '';
--> statement-breakpoint
-- El logo y las fotos de su Instagram y de su página, que se mueven o se quitan desde la consola.
UPDATE `clinic` SET `heroPhotos` = '[{"imageKey":"5e971a00-1060-4000-8000-000000000001","label":"Logo de Séptima Beauty Clinic"},{"imageKey":"5e971a00-1060-4000-8000-000000000002","label":"Pantuflas con el logo de Séptima"},{"imageKey":"5e971a00-1060-4000-8000-000000000003","label":"Productos Toskani"},{"imageKey":"5e971a00-1060-4000-8000-000000000004","label":"Ampolla y toalla bordada de Séptima"},{"imageKey":"5e971a00-1060-4000-8000-000000000005","label":"Clienta en un masaje con velas"}]' WHERE `heroPhotos` = '[]';
--> statement-breakpoint
INSERT INTO `openingRange` (`id`, `userId`, `weekday`, `opens`, `closes`)
SELECT lower(hex(randomblob(16))), NULL, `column1`, `column2`, `column3` FROM (VALUES
	(1, '11:00', '19:00'),
	(2, '11:00', '19:00'),
	(3, '11:00', '19:00'),
	(4, '11:00', '19:00'),
	(5, '11:00', '19:00'),
	(6, '11:00', '18:00'))
WHERE NOT EXISTS (SELECT 1 FROM `openingRange` WHERE `userId` IS NULL);
