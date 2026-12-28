-- Permiso inicial de reportes, solo para la propietaria.
INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `slug`, 'report', 'read' FROM `role` WHERE `slug` = 'owner';
