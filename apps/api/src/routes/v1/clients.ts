import { Hono } from 'hono'
import { and, asc, count, eq, isNull, ne, or } from 'drizzle-orm'
import { client, createDb } from '@septima/db'
import type { Database } from '@septima/db'
import { clientCreateSchema, clientUpdateSchema, normalizePhone } from '@septima/shared'
import { parseBody, parsePagination } from '../../lib/request'
import { contains, foldText, foldedColumn } from '../../lib/search'
import { requirePermission } from '../../middleware/session'
import type { AppEnv } from '../../env'

/** Clientas del salón. Todo el recurso es interno: no se expone en la landing. */
export const clients = new Hono<AppEnv>()

const ANONYMIZED_NAME = 'Clienta anonimizada'

const isActive = isNull(client.anonymizedAt)

function activeClient(id: string) {
  return and(eq(client.id, id), isActive)
}

function matchesSearch(search: string) {
  const text = foldText(search)
  const phone = normalizePhone(search)

  return or(
    contains(foldedColumn(client.fullName), text),
    contains(client.email, text),
    phone ? contains(client.phone, phone) : undefined,
  )
}

type ClientIdentity = { fullName: string; email?: string | null; phone?: string | null }

async function findDuplicate(
  db: Database,
  { fullName, email, phone }: ClientIdentity,
  exceptId = '',
) {
  if (!email && !phone) {
    return undefined
  }

  const [duplicate] = await db
    .select()
    .from(client)
    .where(
      and(
        ne(client.id, exceptId),
        eq(foldedColumn(client.fullName), foldText(fullName)),
        or(
          email ? eq(client.email, email) : undefined,
          phone ? eq(client.phone, phone) : undefined,
        ),
      ),
    )
    .limit(1)

  return duplicate
}

clients.get('/', requirePermission({ client: ['read'] }), async (c) => {
  const db = createDb(c.env.DB)
  const { limit, offset } = parsePagination(c)
  const search = c.req.query('q')?.trim()
  const filter = and(isActive, search ? matchesSearch(search) : undefined)

  // `batch` manda las dos consultas en un solo viaje a D1.
  const [rows, [{ total }]] = await db.batch([
    db
      .select()
      .from(client)
      .where(filter)
      .orderBy(asc(foldedColumn(client.fullName)), asc(client.id))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(client).where(filter),
  ])

  return c.json({ data: rows, total, limit, offset })
})

clients.get('/:id', requirePermission({ client: ['read'] }), async (c) => {
  const db = createDb(c.env.DB)

  const [row] = await db
    .select()
    .from(client)
    .where(activeClient(c.req.param('id')))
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
  const duplicate = await findDuplicate(db, body.data)

  if (duplicate) {
    return c.json({ error: 'duplicate_client', data: duplicate }, 409)
  }

  const [created] = await db
    .insert(client)
    .values({ id: crypto.randomUUID(), ...body.data, consentAt: new Date() })
    .returning()

  return c.json({ data: created }, 201)
})

clients.patch('/:id', requirePermission({ client: ['update'] }), async (c) => {
  const body = await parseBody(c, clientUpdateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const id = c.req.param('id')
  const [current] = await db.select().from(client).where(activeClient(id)).limit(1)

  if (!current) {
    return c.json({ error: 'not_found' }, 404)
  }

  const duplicate = await findDuplicate(db, { ...current, ...body.data }, id)

  if (duplicate) {
    return c.json({ error: 'duplicate_client', data: duplicate }, 409)
  }

  const [updated] = await db
    .update(client)
    .set({ ...body.data, updatedAt: new Date() })
    .where(activeClient(id))
    .returning()

  if (!updated) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.json({ data: updated })
})

// Anonimiza en vez de borrar la fila, para que las citas y los cobros conserven su referencia.
clients.delete('/:id', requirePermission({ client: ['delete'] }), async (c) => {
  const db = createDb(c.env.DB)
  const now = new Date()

  const [anonymized] = await db
    .update(client)
    .set({
      fullName: ANONYMIZED_NAME,
      email: null,
      phone: null,
      notes: null,
      anonymizedAt: now,
      updatedAt: now,
    })
    .where(activeClient(c.req.param('id')))
    .returning({ id: client.id })

  if (!anonymized) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.body(null, 204)
})
