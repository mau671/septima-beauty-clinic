import { Hono } from 'hono'
import { asc, eq } from 'drizzle-orm'
import { createDb, role, rolePermission, user } from '@septima/db'
import type { Database } from '@septima/db'
import { roleCreateSchema, roleUpdateSchema } from '@septima/shared'
import type { PermissionSet, Role } from '@septima/shared'
import { parseBody } from '../../lib/request'
import { hasRole } from '../../lib/users'
import { requirePermission } from '../../middleware/session'
import { isKnownPermission, orderActions, resolvePermissions } from '../../permissions'
import type { AppEnv } from '../../env'

/**
 * Roles y sus permisos. Es lo que la propietaria administra desde el panel: acá
 * se crean los roles y se decide qué puede hacer cada uno. El catálogo de
 * recursos y acciones no se toca desde acá, porque es el contrato de la API.
 */

function groupPermissions(rows: Array<{ resource: string; action: string }>): PermissionSet {
  const permissions: PermissionSet = {}

  for (const row of rows) {
    permissions[row.resource] = [...(permissions[row.resource] ?? []), row.action]
  }

  for (const [resource, actions] of Object.entries(permissions)) {
    permissions[resource] = orderActions(resource, actions)
  }

  return permissions
}

/** Rechaza un recurso o una acción que la API no conoce. */
function unknownPermission(permissions: PermissionSet): string | null {
  for (const [resource, actions] of Object.entries(permissions)) {
    for (const action of actions) {
      if (!isKnownPermission(resource, action)) {
        return `${resource}:${action}`
      }
    }
  }

  return null
}

/** El rol tal como lo ve el panel, con sus permisos agrupados. */
async function readRole(db: Database, slug: string): Promise<Role | null> {
  const [row] = await db.select().from(role).where(eq(role.slug, slug)).limit(1)

  if (!row) {
    return null
  }

  const permissions = await db
    .select({ resource: rolePermission.resource, action: rolePermission.action })
    .from(rolePermission)
    .where(eq(rolePermission.roleSlug, slug))

  return {
    slug: row.slug,
    label: row.label,
    description: row.description,
    rank: row.rank,
    isDefault: row.isDefault,
    permissions: groupPermissions(permissions),
  }
}

function permissionRows(slug: string, permissions: PermissionSet) {
  return Object.entries(permissions).flatMap(([resource, actions]) =>
    actions.map((action) => ({ roleSlug: slug, resource, action })),
  )
}

export const roles = new Hono<AppEnv>()

roles.get('/', requirePermission({ role: ['read'] }), async (c) => {
  const db = createDb(c.env.DB)
  const [roleRows, granted] = await Promise.all([
    db.select().from(role).orderBy(asc(role.rank), asc(role.slug)),
    db
      .select({
        slug: rolePermission.roleSlug,
        resource: rolePermission.resource,
        action: rolePermission.action,
      })
      .from(rolePermission),
  ])

  const data: Array<Role> = roleRows.map((row) => ({
    slug: row.slug,
    label: row.label,
    description: row.description,
    rank: row.rank,
    isDefault: row.isDefault,
    permissions: groupPermissions(granted.filter((permission) => permission.slug === row.slug)),
  }))

  return c.json({ data })
})

roles.post('/', requirePermission({ role: ['create'] }), async (c) => {
  const body = await parseBody(c, roleCreateSchema)

  if (!body.ok) {
    return body.response
  }

  const unknown = unknownPermission(body.data.permissions)

  if (unknown) {
    return c.json({ error: 'unknown_permission', permission: unknown }, 400)
  }

  const db = createDb(c.env.DB)
  const [existing] = await db.select().from(role).where(eq(role.slug, body.data.slug)).limit(1)

  if (existing) {
    return c.json({ error: 'role_exists' }, 409)
  }

  const resolved = resolvePermissions(body.data.permissions)
  const now = new Date()
  const rows = permissionRows(body.data.slug, resolved.permissions)

  // Un lote de D1 es atómico: el rol y sus permisos entran juntos o no entra
  // ninguno.
  await db.batch([
    db.insert(role).values({
      slug: body.data.slug,
      label: body.data.label,
      description: body.data.description ?? null,
      rank: body.data.rank,
      createdAt: now,
      updatedAt: now,
    }),
    ...(rows.length > 0 ? [db.insert(rolePermission).values(rows)] : []),
  ])

  return c.json({ data: await readRole(db, body.data.slug), implied: resolved.implied }, 201)
})

roles.patch('/:slug', requirePermission({ role: ['update'] }), async (c) => {
  const body = await parseBody(c, roleUpdateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const slug = c.req.param('slug')
  const [current] = await db.select().from(role).where(eq(role.slug, slug)).limit(1)

  if (!current) {
    return c.json({ error: 'not_found' }, 404)
  }

  if (body.data.permissions) {
    const unknown = unknownPermission(body.data.permissions)

    if (unknown) {
      return c.json({ error: 'unknown_permission', permission: unknown }, 400)
    }
  }

  const resolved = body.data.permissions ? resolvePermissions(body.data.permissions) : null
  const rows = resolved ? permissionRows(slug, resolved.permissions) : null

  await db.batch([
    db
      .update(role)
      .set({
        label: body.data.label ?? current.label,
        description:
          body.data.description === undefined ? current.description : body.data.description,
        rank: body.data.rank ?? current.rank,
        updatedAt: new Date(),
      })
      .where(eq(role.slug, slug)),
    ...(rows === null ? [] : [db.delete(rolePermission).where(eq(rolePermission.roleSlug, slug))]),
    ...(rows === null || rows.length === 0 ? [] : [db.insert(rolePermission).values(rows)]),
  ])

  return c.json({ data: await readRole(db, slug), implied: resolved?.implied ?? {} })
})

roles.delete('/:slug', requirePermission({ role: ['delete'] }), async (c) => {
  const db = createDb(c.env.DB)
  const slug = c.req.param('slug')
  const [current] = await db.select().from(role).where(eq(role.slug, slug)).limit(1)

  if (!current) {
    return c.json({ error: 'not_found' }, 404)
  }

  if (current.isDefault) {
    return c.json({ error: 'default_role' }, 409)
  }

  const assigned = await db.select({ id: user.id }).from(user).where(hasRole(slug)).limit(1)

  if (assigned.length > 0) {
    return c.json({ error: 'role_in_use' }, 409)
  }

  await db.delete(role).where(eq(role.slug, slug))

  return c.body(null, 204)
})
