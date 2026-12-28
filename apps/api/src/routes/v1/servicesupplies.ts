import { Hono } from 'hono'
import { asc, count, eq, inArray } from 'drizzle-orm'
import { createDb, service, serviceSupply, supply } from '@septima/db'
import { serviceSuppliesSchema } from '@septima/shared'
import { parseBody } from '../../lib/request'
import { requirePermission } from '../../middleware/session'
import type { AppEnv } from '../../env'

/** Los insumos que gasta cada servicio al atender una cita. */
export const serviceSupplies = new Hono<AppEnv>()

serviceSupplies.get('/:id/supplies', requirePermission({ supply: ['read'] }), async (c) => {
  const rows = await createDb(c.env.DB)
    .select({
      supplyId: serviceSupply.supplyId,
      quantity: serviceSupply.quantity,
      name: supply.name,
      brand: supply.brand,
      unit: supply.unit,
    })
    .from(serviceSupply)
    .innerJoin(supply, eq(supply.id, serviceSupply.supplyId))
    .where(eq(serviceSupply.serviceId, c.req.param('id')))
    .orderBy(asc(supply.nameKey))

  return c.json({ data: rows })
})

serviceSupplies.put('/:id/supplies', requirePermission({ supply: ['update'] }), async (c) => {
  const body = await parseBody(c, serviceSuppliesSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const serviceId = c.req.param('id')
  const items = body.data.supplies
  const supplyIds = items.map((item) => item.supplyId)

  const [[target], [{ known }]] = await db.batch([
    db.select({ id: service.id }).from(service).where(eq(service.id, serviceId)).limit(1),
    db.select({ known: count() }).from(supply).where(inArray(supply.id, supplyIds)),
  ])

  if (!target) {
    return c.json({ error: 'not_found' }, 404)
  }

  if (known !== items.length) {
    return c.json({ error: 'unknown_supply' }, 400)
  }

  const clear = db.delete(serviceSupply).where(eq(serviceSupply.serviceId, serviceId))

  await (items.length > 0
    ? db.batch([
        clear,
        db.insert(serviceSupply).values(items.map((item) => ({ serviceId, ...item }))),
      ])
    : clear)

  return c.json({ data: items })
})
