import { Hono } from 'hono'
import { and, asc, count, desc, eq, getTableColumns, lte, ne, sql } from 'drizzle-orm'
import { createDb, supplier, supply, supplyHistory } from '@septima/db'
import type { Database } from '@septima/db'
import {
  SUPPLY_VIEWS,
  supplyCreateSchema,
  supplyMovementCreateSchema,
  supplyUpdateSchema,
  todayInCostaRica,
} from '@septima/shared'
import type { SupplyMovementCreate } from '@septima/shared'
import { parseBody, parsePagination } from '../../lib/request'
import { contains, foldText } from '../../lib/search'
import { requirePermission } from '../../middleware/session'
import type { AppEnv } from '../../env'

/** Insumos del centro y su historial de existencias. */
export const supplies = new Hono<AppEnv>()

const isActive = eq(supply.active, true)
const isLow = and(isActive, lte(supply.stock, supply.minStock))

const VIEW_FILTERS = { active: isActive, low: isLow, inactive: eq(supply.active, false) }

type Author = { userId: string; userName: string }

async function findSupply(db: Database, id: string) {
  const [row] = await db.select().from(supply).where(eq(supply.id, id)).limit(1)

  return row
}

function toNameKey({ name, brand }: { name: string; brand?: string | null }) {
  return foldText(brand ? `${name} ${brand}` : name)
}

async function findConflict(
  db: Database,
  nameKey: string,
  supplierId: string | null | undefined,
  exceptId = '',
) {
  const [[taken], [known]] = await db.batch([
    db
      .select({ id: supply.id })
      .from(supply)
      .where(and(eq(supply.nameKey, nameKey), ne(supply.id, exceptId)))
      .limit(1),
    db
      .select({ id: supplier.id })
      .from(supplier)
      .where(eq(supplier.id, supplierId ?? ''))
      .limit(1),
  ])

  if (taken) {
    return 'duplicate_supply'
  }

  return supplierId && !known ? 'unknown_supplier' : null
}

// `batch` es atómico y la cantidad se calcula en la base, así dos cambios a la vez no se pisan.
function applyMovement(db: Database, id: string, movement: SupplyMovementCreate, author: Author) {
  const currentStock = sql<number>`(select ${supply.stock} from ${supply} where ${supply.id} = ${id})`
  const isEntry = movement.kind === 'entry'
  const quantity = isEntry
    ? sql<number>`${movement.quantity}`
    : sql<number>`${movement.countedStock} - ${currentStock}`

  return db.batch([
    db.insert(supplyHistory).values({
      id: crypto.randomUUID(),
      supplyId: id,
      kind: movement.kind,
      quantity,
      note: movement.note || null,
      occurredOn: isEntry ? movement.occurredOn : todayInCostaRica(),
      ...author,
    }),
    db
      .update(supply)
      .set({
        stock: isEntry ? sql`${supply.stock} + ${movement.quantity}` : movement.countedStock,
        updatedAt: new Date(),
      })
      .where(eq(supply.id, id))
      .returning(),
  ])
}

supplies.get('/', requirePermission({ supply: ['read'] }), async (c) => {
  const db = createDb(c.env.DB)
  const { limit, offset } = parsePagination(c)
  const view = SUPPLY_VIEWS.find((name) => name === c.req.query('view')) ?? 'active'
  const search = c.req.query('q')?.trim()
  const filter = and(
    VIEW_FILTERS[view],
    search ? contains(supply.nameKey, foldText(search)) : undefined,
  )

  const [rows, [{ total }], [{ lowTotal }]] = await db.batch([
    db.select().from(supply).where(filter).orderBy(asc(supply.nameKey)).limit(limit).offset(offset),
    db.select({ total: count() }).from(supply).where(filter),
    db.select({ lowTotal: count() }).from(supply).where(isLow),
  ])

  return c.json({ data: rows, total, lowTotal, limit, offset })
})

supplies.get('/:id/movements', requirePermission({ supply: ['read'] }), async (c) => {
  const db = createDb(c.env.DB)
  const { limit, offset } = parsePagination(c)
  const filter = eq(supplyHistory.supplyId, c.req.param('id'))

  const [rows, [{ total }]] = await db.batch([
    db
      .select({
        ...getTableColumns(supplyHistory),
        // Cuánto quedaba tras cada movimiento es la suma de todos hasta ese.
        stockAfter: sql<number>`sum(${supplyHistory.quantity}) over (order by ${supplyHistory.createdAt}, rowid)`,
      })
      .from(supplyHistory)
      .where(filter)
      .orderBy(desc(supplyHistory.createdAt), desc(sql`rowid`))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(supplyHistory).where(filter),
  ])

  // Todo insumo nace con un movimiento, así que sin ninguno es que no existe.
  if (total === 0) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.json({ data: rows, total, limit, offset })
})

supplies.post('/', requirePermission({ supply: ['create'] }), async (c) => {
  const session = c.get('session')
  const body = await parseBody(c, supplyCreateSchema)

  if (!body.ok) {
    return body.response
  }

  if (!session) {
    return c.json({ error: 'unauthorized' }, 401)
  }

  const db = createDb(c.env.DB)
  const { initialStock, ...fields } = body.data
  const nameKey = toNameKey(fields)
  const conflict = await findConflict(db, nameKey, fields.supplierId)

  if (conflict) {
    return c.json({ error: conflict }, 409)
  }

  const id = crypto.randomUUID()
  const [[created]] = await db.batch([
    db
      .insert(supply)
      .values({ id, ...fields, nameKey, stock: initialStock })
      .returning(),
    db.insert(supplyHistory).values({
      id: crypto.randomUUID(),
      supplyId: id,
      kind: 'initial',
      quantity: initialStock,
      occurredOn: todayInCostaRica(),
      userId: session.user.id,
      userName: session.user.name,
    }),
  ])

  return c.json({ data: created }, 201)
})

supplies.patch('/:id', requirePermission({ supply: ['update'] }), async (c) => {
  const body = await parseBody(c, supplyUpdateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const id = c.req.param('id')
  const current = await findSupply(db, id)

  if (!current) {
    return c.json({ error: 'not_found' }, 404)
  }

  const nameKey = toNameKey({ ...current, ...body.data })
  const conflict = await findConflict(db, nameKey, body.data.supplierId, id)

  if (conflict) {
    return c.json({ error: conflict }, 409)
  }

  const [updated] = await db
    .update(supply)
    .set({ ...body.data, nameKey, updatedAt: new Date() })
    .where(eq(supply.id, id))
    .returning()

  return c.json({ data: updated })
})

supplies.post('/:id/movements', requirePermission({ supply: ['update'] }), async (c) => {
  const session = c.get('session')
  const body = await parseBody(c, supplyMovementCreateSchema)

  if (!body.ok) {
    return body.response
  }

  if (!session) {
    return c.json({ error: 'unauthorized' }, 401)
  }

  const db = createDb(c.env.DB)
  const id = c.req.param('id')
  const current = await findSupply(db, id)

  if (!current) {
    return c.json({ error: 'not_found' }, 404)
  }

  if (!current.active) {
    return c.json({ error: 'inactive_supply' }, 409)
  }

  const [, [updated]] = await applyMovement(db, id, body.data, {
    userId: session.user.id,
    userName: session.user.name,
  })

  return c.json({ data: updated }, 201)
})
