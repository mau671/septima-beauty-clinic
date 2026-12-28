import { Hono } from 'hono'
import { and, asc, eq, ne } from 'drizzle-orm'
import { createDb, supplier } from '@septima/db'
import type { Database } from '@septima/db'
import { supplierCreateSchema, supplierUpdateSchema } from '@septima/shared'
import { parseBody } from '../../lib/request'
import { foldText } from '../../lib/search'
import { requirePermission } from '../../middleware/session'
import type { AppEnv } from '../../env'

/** Proveedores del centro. Son parte de los insumos y usan sus mismos permisos. */
export const suppliers = new Hono<AppEnv>()

async function isNameTaken(db: Database, name: string, exceptId = '') {
  const [taken] = await db
    .select({ id: supplier.id })
    .from(supplier)
    .where(and(eq(supplier.nameKey, foldText(name)), ne(supplier.id, exceptId)))
    .limit(1)

  return taken !== undefined
}

suppliers.get('/', requirePermission({ supply: ['read'] }), async (c) => {
  const rows = await createDb(c.env.DB).select().from(supplier).orderBy(asc(supplier.nameKey))

  return c.json({ data: rows })
})

suppliers.post('/', requirePermission({ supply: ['create'] }), async (c) => {
  const body = await parseBody(c, supplierCreateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)

  if (await isNameTaken(db, body.data.name)) {
    return c.json({ error: 'duplicate_supplier' }, 409)
  }

  const [created] = await db
    .insert(supplier)
    .values({ id: crypto.randomUUID(), ...body.data, nameKey: foldText(body.data.name) })
    .returning()

  return c.json({ data: created }, 201)
})

suppliers.patch('/:id', requirePermission({ supply: ['update'] }), async (c) => {
  const body = await parseBody(c, supplierUpdateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const id = c.req.param('id')
  const { name } = body.data

  if (name && (await isNameTaken(db, name, id))) {
    return c.json({ error: 'duplicate_supplier' }, 409)
  }

  const [updated] = await db
    .update(supplier)
    .set({ ...body.data, nameKey: name ? foldText(name) : undefined, updatedAt: new Date() })
    .where(eq(supplier.id, id))
    .returning()

  if (!updated) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.json({ data: updated })
})
