import { Hono } from 'hono'
import { requirePermission } from '../../middleware/session'
import { permissionCatalog } from '../../permissions'
import type { AppEnv } from '../../env'

/**
 * El catálogo de permisos como matriz: cada recurso con sus acciones y lo que
 * cada acción arrastra. El panel lo usa para dibujar la matriz sin repetir el
 * catálogo, y así una acción nueva aparece sola.
 */
export const permissions = new Hono<AppEnv>()

permissions.get('/', requirePermission({ role: ['read'] }), (c) =>
  c.json({ data: permissionCatalog() }),
)
