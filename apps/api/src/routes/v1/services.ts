import { Hono } from 'hono'
import { and, eq, or } from 'drizzle-orm'
import { createDb, service } from '@septima/db'
import { serviceCreateSchema, serviceUpdateSchema } from '@septima/shared'
import { parseBody, parsePagination } from '../../lib/request'
import { requirePermission } from '../../middleware/session'
import { can } from '../../permissions'
import type { AppEnv } from '../../env'

/**
 * Servicios del catálogo. Un solo endpoint por recurso: la landing recibe los
 * publicados y el panel recibe todo, porque el rol de la sesión cambia el
 * filtro, no la ruta.
 */
export const services = new Hono<AppEnv>()

services.get('/', async (c) => {
  const db = createDb(c.env.DB)
  const { limit, offset } = parsePagination(c)
  const manages = can(c.get('authz'), c.get('session')?.user.role, { service: ['update'] })

  const rows = await db
    .select()
    .from(service)
    .where(manages ? undefined : eq(service.status, 'published'))
    .orderBy(service.sortOrder, service.name)
    .limit(limit)
    .offset(offset)

  return c.json({ data: rows, limit, offset })
})

services.get('/:id', async (c) => {
  const db = createDb(c.env.DB)
  const { id } = c.req.param()
  const manages = can(c.get('authz'), c.get('session')?.user.role, { service: ['update'] })

  const [row] = await db
    .select()
    .from(service)
    .where(or(eq(service.id, id), eq(service.slug, id)))
    .limit(1)

  if (!row || (!manages && row.status !== 'published')) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.json({ data: row })
})

services.post('/', requirePermission({ service: ['create'] }), async (c) => {
  const body = await parseBody(c, serviceCreateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const [created] = await db
    .insert(service)
    .values({
      id: crypto.randomUUID(),
      ...body.data,
      publishedAt: body.data.status === 'published' ? new Date() : null,
    })
    .returning()

  return c.json({ data: created }, 201)
})

services.patch('/:id', requirePermission({ service: ['update'] }), async (c) => {
  const body = await parseBody(c, serviceUpdateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const { id } = c.req.param()
  const [existing] = await db
    .select()
    .from(service)
    .where(or(eq(service.id, id), eq(service.slug, id)))
    .limit(1)

  if (!existing) {
    return c.json({ error: 'not_found' }, 404)
  }

  const [updated] = await db
    .update(service)
    .set({
      ...body.data,
      updatedAt: new Date(),
      publishedAt:
        body.data.status === 'published' && !existing.publishedAt
          ? new Date()
          : existing.publishedAt,
    })
    .where(eq(service.id, existing.id))
    .returning()

  return c.json({ data: updated })
})

services.delete('/:id', requirePermission({ service: ['delete'] }), async (c) => {
  const db = createDb(c.env.DB)
  const { id } = c.req.param()

  const [deleted] = await db
    .delete(service)
    .where(and(or(eq(service.id, id), eq(service.slug, id))))
    .returning()

  if (!deleted) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.body(null, 204)
})
