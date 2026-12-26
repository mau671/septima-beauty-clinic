import { Hono } from 'hono'
import type { Context } from 'hono'
import { and, count, eq, inArray, ne, or } from 'drizzle-orm'
import { createDb, service, serviceProfessional, user } from '@septima/db'
import type { Database } from '@septima/db'
import { CONTENT_STATUS, serviceCreateSchema, serviceUpdateSchema } from '@septima/shared'
import { parseBody, parsePagination } from '../../lib/request'
import { contains, foldText, foldedColumn } from '../../lib/search'
import { requirePermission } from '../../middleware/session'
import { can } from '../../permissions'
import type { AppEnv } from '../../env'

export const services = new Hono<AppEnv>()

function manages(c: Context<AppEnv>) {
  const authz = c.get('authz')
  const role = c.get('session')?.user.role

  return (
    can(authz, role, { service: ['create'] }) ||
    can(authz, role, { service: ['update'] }) ||
    can(authz, role, { service: ['delete'] })
  )
}

// Se reutilizan las cuentas internas. No se considera profesional a una cuenta
// que solo puede consultar el catálogo o enviar reseñas.
async function eligible(db: Database, c: Context<AppEnv>) {
  const rows = await db
    .select({ id: user.id, name: user.name, role: user.role, banned: user.banned })
    .from(user)
    .orderBy(user.name, user.id)
  const authz = c.get('authz')

  return rows
    .filter(
      (row) =>
        !row.banned &&
        (can(authz, row.role, { client: ['update'] }) ||
          can(authz, row.role, { service: ['update'] })),
    )
    .map(({ id, name }) => ({ id, name }))
}

async function validProfessionals(db: Database, c: Context<AppEnv>, ids: Array<string>) {
  if (ids.length === 0) {
    return true
  }
  const allowed = new Set((await eligible(db, c)).map((row) => row.id))
  return ids.every((id) => allowed.has(id))
}

async function withProfessionals(db: Database, rows: Array<typeof service.$inferSelect>) {
  if (rows.length === 0) {
    return []
  }
  const links = await db
    .select()
    .from(serviceProfessional)
    .where(
      inArray(
        serviceProfessional.serviceId,
        rows.map((row) => row.id),
      ),
    )
  const grouped = new Map<string, Array<string>>()
  for (const link of links) {
    grouped.set(link.serviceId, [...(grouped.get(link.serviceId) ?? []), link.userId])
  }
  return rows.map((row) => ({ ...row, professionalIds: grouped.get(row.id) ?? [] }))
}

function identifier(id: string) {
  return or(eq(service.id, id), eq(service.slug, id))
}

function duplicate(error: unknown) {
  return /UNIQUE constraint failed/i.test(
    String(error) + (error instanceof Error ? String(error.cause) : ''),
  )
}

services.get('/', async (c) => {
  const db = createDb(c.env.DB)
  const { limit, offset } = parsePagination(c)
  if (!Number.isSafeInteger(limit) || !Number.isSafeInteger(offset)) {
    return c.json({ error: 'invalid_body' }, 400)
  }
  const admin = manages(c)
  const requestedStatus = c.req.query('status')
  const status = CONTENT_STATUS.find((value) => value === requestedStatus)
  const category = c.req.query('category')?.trim()
  const q = c.req.query('q')?.trim().slice(0, 120)
  if (requestedStatus && !status) {
    return c.json({ error: 'invalid_body' }, 400)
  }
  const filter = and(
    admin ? undefined : eq(service.status, 'published'),
    status ? eq(service.status, status) : undefined,
    category ? eq(service.category, category) : undefined,
    q ? contains(foldedColumn(service.name), foldText(q)) : undefined,
  )
  const [rows, [{ total }]] = await db.batch([
    db
      .select()
      .from(service)
      .where(filter)
      .orderBy(service.sortOrder, service.name, service.id)
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(service).where(filter),
  ])
  return c.json({ data: admin ? await withProfessionals(db, rows) : rows, total, limit, offset })
})

services.get('/catalog/categories', async (c) => {
  const db = createDb(c.env.DB)
  const rows = await db
    .selectDistinct({ name: service.category })
    .from(service)
    .where(manages(c) ? undefined : eq(service.status, 'published'))
    .orderBy(service.category)
  return c.json({ data: rows.flatMap((row) => (row.name === null ? [] : [row.name])) })
})

services.get('/team/eligible', async (c) => {
  if (!c.get('session')) {
    return c.json({ error: 'unauthorized' }, 401)
  }
  if (!manages(c)) {
    return c.json({ error: 'forbidden' }, 403)
  }
  return c.json({ data: await eligible(createDb(c.env.DB), c) })
})

services.get('/:id', async (c) => {
  const db = createDb(c.env.DB)
  const [row] = await db
    .select()
    .from(service)
    .where(identifier(c.req.param('id')))
    .limit(1)
  const admin = manages(c)
  if (!row || (!admin && row.status !== 'published')) {
    return c.json({ error: 'not_found' }, 404)
  }
  return c.json({ data: admin ? (await withProfessionals(db, [row]))[0] : row })
})

services.post('/', requirePermission({ service: ['create'] }), async (c) => {
  const body = await parseBody(c, serviceCreateSchema)
  if (!body.ok) {
    return body.response
  }
  const db = createDb(c.env.DB)
  const { professionalIds, ...fields } = body.data
  const ids = [...new Set(professionalIds ?? [])]
  if (!(await validProfessionals(db, c, ids))) {
    return c.json({ error: 'invalid_professional' }, 400)
  }
  const [existing] = await db
    .select({ id: service.id })
    .from(service)
    .where(eq(service.slug, fields.slug))
    .limit(1)
  if (existing) {
    return c.json({ error: 'duplicate_service' }, 409)
  }
  const id = crypto.randomUUID()
  const insert = db
    .insert(service)
    .values({ id, ...fields, publishedAt: fields.status === 'published' ? new Date() : null })
    .returning()
  try {
    const [created] = ids.length
      ? (
          await db.batch([
            insert,
            db.insert(serviceProfessional).values(ids.map((userId) => ({ serviceId: id, userId }))),
          ])
        )[0]
      : await insert
    return c.json({ data: { ...created, professionalIds: ids } }, 201)
  } catch (error) {
    if (duplicate(error)) {
      return c.json({ error: 'duplicate_service' }, 409)
    }
    throw error
  }
})

services.patch('/:id', requirePermission({ service: ['update'] }), async (c) => {
  const body = await parseBody(c, serviceUpdateSchema)
  if (!body.ok) {
    return body.response
  }
  const db = createDb(c.env.DB)
  const [existing] = await db
    .select()
    .from(service)
    .where(identifier(c.req.param('id')))
    .limit(1)
  if (!existing) {
    return c.json({ error: 'not_found' }, 404)
  }
  const { professionalIds, ...fields } = body.data
  const ids = professionalIds === undefined ? undefined : [...new Set(professionalIds)]
  if (ids && !(await validProfessionals(db, c, ids))) {
    return c.json({ error: 'invalid_professional' }, 400)
  }
  if (fields.slug) {
    const [other] = await db
      .select({ id: service.id })
      .from(service)
      .where(and(eq(service.slug, fields.slug), ne(service.id, existing.id)))
      .limit(1)
    if (other) {
      return c.json({ error: 'duplicate_service' }, 409)
    }
  }
  const update = db
    .update(service)
    .set({
      ...fields,
      updatedAt: new Date(),
      publishedAt:
        fields.status === 'published' && !existing.publishedAt ? new Date() : existing.publishedAt,
    })
    .where(eq(service.id, existing.id))
    .returning()
  try {
    if (ids === undefined) {
      const [row] = await update
      return c.json({ data: (await withProfessionals(db, [row]))[0] })
    }
    const remove = db
      .delete(serviceProfessional)
      .where(eq(serviceProfessional.serviceId, existing.id))
    const [[row]] = ids.length
      ? await db.batch([
          update,
          remove,
          db
            .insert(serviceProfessional)
            .values(ids.map((userId) => ({ serviceId: existing.id, userId }))),
        ])
      : await db.batch([update, remove])
    return c.json({ data: { ...row, professionalIds: ids } })
  } catch (error) {
    if (duplicate(error)) {
      return c.json({ error: 'duplicate_service' }, 409)
    }
    throw error
  }
})

// La baja conserva el identificador para las citas y los cobros históricos.
services.delete('/:id', requirePermission({ service: ['delete'] }), async (c) => {
  const db = createDb(c.env.DB)
  const [row] = await db
    .update(service)
    .set({ status: 'archived', updatedAt: new Date() })
    .where(identifier(c.req.param('id')))
    .returning()
  if (!row) {
    return c.json({ error: 'not_found' }, 404)
  }
  return c.body(null, 204)
})
