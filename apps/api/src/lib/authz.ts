import { asc } from 'drizzle-orm'
import { role, rolePermission } from '@septima/db'
import type { Database } from '@septima/db'
import { buildRoles } from '../permissions'
import type { Authz } from '../permissions'

/**
 * Carga los roles y sus permisos en una sola lectura. La instancia de Better
 * Auth se crea por request, así que el mapa también: un cambio de permisos
 * aplica en la siguiente petición, sin caché que invalidar.
 */
export async function loadAuthz(db: Database): Promise<Authz> {
  const [roleRows, permissionRows] = await Promise.all([
    db.select().from(role).orderBy(asc(role.rank)),
    db
      .select({
        slug: rolePermission.roleSlug,
        resource: rolePermission.resource,
        action: rolePermission.action,
      })
      .from(rolePermission),
  ])

  return {
    roles: buildRoles(
      roleRows.map((row) => row.slug),
      permissionRows,
    ),
    defaultRole: roleRows.find((row) => row.isDefault)?.slug ?? null,
  }
}
