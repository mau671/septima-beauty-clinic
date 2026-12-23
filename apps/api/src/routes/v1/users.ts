import { Hono } from 'hono'
import { and, asc, eq, like, or, sql } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
import { createDb, user } from '@septima/db'
import { userUpdateSchema } from '@septima/shared'
import { parseBody, parsePagination } from '../../lib/request'
import { adminLeft, hasRole } from '../../lib/users'
import { requirePermission } from '../../middleware/session'
import { can, roleNames } from '../../permissions'
import type { AppEnv } from '../../env'

/**
 * Cuentas que pueden entrar al sistema. El rol se cambia con un `PATCH` sobre
 * la cuenta, que es la misma forma de cualquier otra edición: no hay un
 * endpoint aparte para asignar roles.
 *
 * Crear cuentas, banéarlas y cerrarles las sesiones lo resuelve el plugin de
 * admin de Better Auth en `/api/v1/auth/admin/*`, con los mismos permisos.
 */
export const users = new Hono<AppEnv>()

users.get('/', requirePermission({ user: ['list'] }), async (c) => {
  const db = createDb(c.env.DB)
  const { limit, offset } = parsePagination(c)
  const role = c.req.query('role')
  const search = c.req.query('q')

  const filters: Array<SQL> = []

  if (role) {
    filters.push(hasRole(role))
  }

  if (search) {
    const pattern = `%${search}%`
    const searchFilter = or(like(user.name, pattern), like(user.email, pattern))

    if (searchFilter) {
      filters.push(searchFilter)
    }
  }

  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
      createdAt: user.createdAt,
    })
    .from(user)
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(asc(user.name))
    .limit(limit)
    .offset(offset)

  const [total] = await db
    .select({ count: sql<number>`count(*)` })
    .from(user)
    .where(filters.length > 0 ? and(...filters) : undefined)

  return c.json({ data: rows, total: total.count, limit, offset })
})

users.patch('/:id', requirePermission({ user: ['update'] }), async (c) => {
  const body = await parseBody(c, userUpdateSchema)

  if (!body.ok) {
    return body.response
  }

  const authz = c.get('authz')
  const session = c.get('session')

  if (!session) {
    return c.json({ error: 'unauthorized' }, 401)
  }

  if (body.data.role && !can(authz, session.user.role, { user: ['set-role'] })) {
    return c.json({ error: 'forbidden' }, 403)
  }

  const db = createDb(c.env.DB)
  const id = c.req.param('id')
  const [target] = await db.select().from(user).where(eq(user.id, id)).limit(1)

  if (!target) {
    return c.json({ error: 'not_found' }, 404)
  }

  const unknown = (body.data.role ?? []).filter((slug) => !authz.roles[slug])

  if (unknown.length > 0) {
    return c.json({ error: 'unknown_role', roles: unknown }, 400)
  }

  if (body.data.role) {
    const nextRole = body.data.role.join(',')

    // Ni quitarse a sí mismo la administración ni dejar el sistema sin nadie
    // que pueda administrar.
    const keepsAdmin =
      !target.banned &&
      (can(authz, nextRole, { user: ['set-role'] }) || (await adminLeft(db, authz, id)))

    if (!keepsAdmin) {
      return c.json({ error: 'last_admin' }, 409)
    }

    await c.get('auth').api.setRole({
      body: { userId: id, role: body.data.role },
      headers: c.req.raw.headers,
    })
  }

  const [updated] = await db.select().from(user).where(eq(user.id, id)).limit(1)

  return c.json({
    data: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      roles: roleNames(updated.role),
      banned: updated.banned,
      createdAt: updated.createdAt,
    },
  })
})
