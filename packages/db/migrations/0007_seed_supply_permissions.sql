-- Permisos iniciales de insumos. Se leen de `role` para no fallar si un rol ya no existe.
INSERT OR IGNORE INTO `rolePermission` (`roleSlug`, `resource`, `action`)
SELECT `role`.`slug`, 'supply', `permission`.`column2`
FROM (VALUES ('owner', 'read'), ('owner', 'create'), ('owner', 'update'), ('staff', 'read')) AS `permission`
INNER JOIN `role` ON `role`.`slug` = `permission`.`column1`;
