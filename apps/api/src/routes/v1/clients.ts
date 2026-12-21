import { Hono } from 'hono'
import { asc, eq } from 'drizzle-orm'
import { client, createDb } from '@septima/db'
import { clientCreateSchema, clientUpdateSchema } from '@septima/shared'
import { parseBody, parsePagination } from '../../lib/request'
import { requirePermission } from '../../middleware/session'
import type { AppEnv } from '../../env'

/** Clientas del salón. Todo el recurso es interno: no se expone en la landing. */
export const clients = new Hono<AppEnv>()

clients.get('/', requirePermission({ client: ['read'] }), async (c) => {
  const db = createDb(c.env.DB)
  const { limit, offset } = parsePagination(c)

  const rows = await db
    .select()
    .from(client)
    .orderBy(asc(client.fullName))
    .limit(limit)
    .offset(offset)

  return c.json({ data: rows, limit, offset })
})

clients.get('/:id', requirePermission({ client: ['read'] }), async (c) => {
  const db = createDb(c.env.DB)

  const [row] = await db
    .select()
    .from(client)
    .where(eq(client.id, c.req.param('id')))
    .limit(1)

  if (!row) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.json({ data: row })
})

clients.post('/', requirePermission({ client: ['create'] }), async (c) => {
  const body = await parseBody(c, clientCreateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const [created] = await db
    .insert(client)
    .values({ id: crypto.randomUUID(), ...body.data })
    .returning()

  return c.json({ data: created }, 201)
})

clients.patch('/:id', requirePermission({ client: ['update'] }), async (c) => {
  const body = await parseBody(c, clientUpdateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const [updated] = await db
    .update(client)
    .set({ ...body.data, updatedAt: new Date() })
    .where(eq(client.id, c.req.param('id')))
    .returning()

  if (!updated) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.json({ data: updated })
})

clients.delete('/:id', requirePermission({ client: ['delete'] }), async (c) => {
  const db = createDb(c.env.DB)

  const [deleted] = await db
    .delete(client)
    .where(eq(client.id, c.req.param('id')))
    .returning()

  if (!deleted) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.body(null, 204)
})
