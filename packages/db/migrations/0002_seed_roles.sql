-- Roles de partida y sus permisos. Es una migración de datos y no un script
-- aparte para que cualquier base, local o remota, arranque con los roles ya
-- puestos: sin un rol por defecto la API responde 503 a propósito.
--
-- Los permisos se repiten con `INSERT OR IGNORE` sobre una llave primaria, así
-- que volver a aplicarla no rompe nada. Los roles y lo que puede cada uno se
-- administran después desde el panel; esta migración es solo el punto de
-- partida, y por eso no cambia si alguien edita los permisos.

INSERT OR IGNORE INTO `role` (`slug`, `label`, `description`, `rank`, `isDefault`, `createdAt`, `updatedAt`) VALUES
	('owner', 'Propietario', 'La dueña del salón: administra el contenido, el personal, las clientas y las cuentas.', 0, false, unixepoch(), unixepoch()),
	('staff', 'Colaboradora', 'Atiende, agenda y modera reseñas, pero no publica contenido ni administra cuentas.', 10, false, unixepoch(), unixepoch()),
	('client', 'Clienta', 'Quien se registra desde el sitio: ve el contenido publicado y deja su reseña.', 20, true, unixepoch(), unixepoch());

INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`) VALUES
	('owner', 'user', 'create'),
	('owner', 'user', 'list'),
	('owner', 'user', 'set-role'),
	('owner', 'user', 'ban'),
	('owner', 'user', 'impersonate'),
	('owner', 'user', 'impersonate-admins'),
	('owner', 'user', 'delete'),
	('owner', 'user', 'set-password'),
	('owner', 'user', 'set-email'),
	('owner', 'user', 'set-phone'),
	('owner', 'user', 'get'),
	('owner', 'user', 'update'),
	('owner', 'session', 'list'),
	('owner', 'session', 'revoke'),
	('owner', 'session', 'delete'),
	('owner', 'service', 'read'),
	('owner', 'service', 'create'),
	('owner', 'service', 'update'),
	('owner', 'service', 'delete'),
	('owner', 'review', 'read'),
	('owner', 'review', 'submit'),
	('owner', 'review', 'moderate'),
	('owner', 'review', 'delete'),
	('owner', 'client', 'read'),
	('owner', 'client', 'create'),
	('owner', 'client', 'update'),
	('owner', 'client', 'delete'),
	('owner', 'role', 'read'),
	('owner', 'role', 'create'),
	('owner', 'role', 'update'),
	('owner', 'role', 'delete'),
	('staff', 'service', 'read'),
	('staff', 'review', 'read'),
	('staff', 'review', 'submit'),
	('staff', 'review', 'moderate'),
	('staff', 'client', 'read'),
	('staff', 'client', 'create'),
	('staff', 'client', 'update'),
	('staff', 'role', 'read'),
	('client', 'service', 'read'),
	('client', 'review', 'read'),
	('client', 'review', 'submit');
