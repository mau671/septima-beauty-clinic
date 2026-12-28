-- Permisos iniciales de contenido. Solo la propietaria publica.
INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `role`.`slug`, 'post', `permission`.`column1`
FROM (VALUES ('read'), ('create'), ('update')) AS `permission`
INNER JOIN `role` ON `role`.`slug` = 'owner';
