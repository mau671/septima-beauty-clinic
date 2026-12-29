-- La agenda y la caja para quien atiende, y los dos permisos que solo tiene la
-- propietaria: agendar fuera de horario, que es lo que hace de forma
-- extraordinaria, y anular un cobro.
INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `slug`, 'schedule', 'read' FROM `role` WHERE `slug` IN ('owner', 'staff');

INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `slug`, 'schedule', 'update' FROM `role` WHERE `slug` IN ('owner', 'staff');

INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `slug`, 'appointment', 'read' FROM `role` WHERE `slug` IN ('owner', 'staff');

INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `slug`, 'appointment', 'create' FROM `role` WHERE `slug` IN ('owner', 'staff');

INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `slug`, 'appointment', 'update' FROM `role` WHERE `slug` IN ('owner', 'staff');

INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `slug`, 'appointment', 'override' FROM `role` WHERE `slug` = 'owner';

INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `slug`, 'payment', 'read' FROM `role` WHERE `slug` IN ('owner', 'staff');

INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `slug`, 'payment', 'create' FROM `role` WHERE `slug` IN ('owner', 'staff');

INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `slug`, 'payment', 'void' FROM `role` WHERE `slug` = 'owner';
