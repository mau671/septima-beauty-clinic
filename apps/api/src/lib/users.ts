import { sql } from 'drizzle-orm'
import { user } from '@septima/db'
import type { Database } from '@septima/db'
import { can } from '../permissions'
import type { Authz, Permission } from '../permissions'

/** La acción que distingue a una cuenta que administra de una que no. */
export const ADMIN_PERMISSION: Permission = { user: ['set-role'] }

/**
 * `user.role` guarda los nombres de rol separados por coma, así que la
 * comparación incluye las comas para no confundir `staff` con `staffs`.
 */
export function hasRole(slug: string) {
  return sql`(',' || ${user.role} || ',') LIKE ${`%,${slug},%`}`
}

/**
 * ¿Queda alguna cuenta activa con permiso para administrar usuarios? Es el
 * seguro contra dejar el sistema sin quien lo maneje. `skipUserId` simula el
 * cambio que se está por hacer.
 */
export async function adminLeft(db: Database, authz: Authz, skipUserId: string): Promise<boolean> {
  const rows = await db.select({ id: user.id, role: user.role, banned: user.banned }).from(user)

  return rows.some(
    (row) => row.id !== skipUserId && !row.banned && can(authz, row.role, ADMIN_PERMISSION),
  )
}
