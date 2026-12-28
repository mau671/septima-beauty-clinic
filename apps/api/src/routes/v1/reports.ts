import { Hono } from 'hono'
import { and, asc, between, count, eq, gte, lt, ne, sql } from 'drizzle-orm'
import { client, createDb, supply, supplyHistory } from '@septima/db'
import type { Context } from 'hono'
import type { SupplyMovementKind } from '@septima/shared'
import { reportPeriodSchema } from '@septima/shared'
import { requirePermission } from '../../middleware/session'
import type { AppEnv } from '../../env'

/** Reportes operativos de un período, con ambos días incluidos. Solo leen. */
export const reports = new Hono<AppEnv>()

const DAY_MS = 86_400_000

reports.use('*', requirePermission({ report: ['read'] }))

function readPeriod(c: Context<AppEnv>) {
  return reportPeriodSchema.safeParse(c.req.query()).data
}

// Costa Rica no cambia de hora, así que su medianoche siempre es a las 06:00 UTC.
function startOfDay(day: string) {
  return new Date(`${day}T00:00:00-06:00`)
}

// Cada columna lleva su alias porque D1 junta las que tienen la misma expresión.
function quantityOf(kind: SupplyMovementKind) {
  return sql<number>`sum(iif(${supplyHistory.kind} = ${kind}, ${supplyHistory.quantity}, 0))`
}

function countOf(kind: SupplyMovementKind) {
  return sql<number>`count(iif(${supplyHistory.kind} = ${kind}, 1, null))`
}

reports.get('/clients', async (c) => {
  const period = readPeriod(c)

  if (!period) {
    return c.json({ error: 'invalid_period' }, 400)
  }

  const db = createDb(c.env.DB)
  const filter = and(
    gte(client.createdAt, startOfDay(period.from)),
    lt(client.createdAt, new Date(startOfDay(period.to).getTime() + DAY_MS)),
  )

  const [rows, [totals]] = await db.batch([
    db
      .select({
        fullName: client.fullName,
        createdAt: client.createdAt,
        consentAt: client.consentAt,
      })
      .from(client)
      .where(filter)
      .orderBy(asc(client.createdAt), asc(client.fullName)),
    db
      .select({ newClients: count(), withConsent: count(client.consentAt) })
      .from(client)
      .where(filter),
  ])

  return c.json({ data: { ...totals, rows } })
})

reports.get('/supplies', async (c) => {
  const period = readPeriod(c)

  if (!period) {
    return c.json({ error: 'invalid_period' }, 400)
  }

  const db = createDb(c.env.DB)
  // La existencia inicial no es una compra ni un consumo del período.
  const filter = and(
    between(supplyHistory.occurredOn, period.from, period.to),
    ne(supplyHistory.kind, 'initial'),
  )

  const [rows, [totals]] = await db.batch([
    db
      .select({
        name: supply.name,
        brand: supply.brand,
        unit: supply.unit,
        entered: quantityOf('entry').as('entered'),
        // El consumo se guarda en negativo porque sale, y el reporte dice cuánto se gastó.
        consumed: sql<number>`-${quantityOf('consumption')}`.as('consumed'),
        adjusted: quantityOf('adjustment').as('adjusted'),
      })
      .from(supplyHistory)
      .innerJoin(supply, eq(supply.id, supplyHistory.supplyId))
      .where(filter)
      .groupBy(supply.id)
      .orderBy(asc(supply.nameKey)),
    db
      .select({
        entries: countOf('entry').as('entries'),
        consumptions: countOf('consumption').as('consumptions'),
        adjustments: countOf('adjustment').as('adjustments'),
      })
      .from(supplyHistory)
      .where(filter),
  ])

  return c.json({ data: { ...totals, rows } })
})
