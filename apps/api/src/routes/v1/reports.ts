import { Hono } from 'hono'
import { and, asc, between, count, desc, eq, gte, isNull, lt, ne, sql } from 'drizzle-orm'
import {
  appointment,
  client,
  createDb,
  payment,
  paymentLine,
  supply,
  supplyHistory,
  user,
} from '@septima/db'
import type { Context } from 'hono'
import type { AnySQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { AppointmentStatus, ReportPeriod, SupplyMovementKind } from '@septima/shared'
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

// El final es la medianoche siguiente, para incluir todo el último día.
function instantsOf({ from, to }: ReportPeriod) {
  return { start: startOfDay(from), end: new Date(startOfDay(to).getTime() + DAY_MS) }
}

function within(column: AnySQLiteColumn<{ data: Date }>, start: Date, end: Date) {
  return and(gte(column, start), lt(column, end))
}

function countStatus(status: AppointmentStatus) {
  return sql<number>`count(iif(${appointment.status} = ${status}, 1, null))`
}

// Cada columna lleva su alias porque D1 junta las que tienen la misma expresión.
function quantityOf(kind: SupplyMovementKind) {
  return sql<number>`sum(iif(${supplyHistory.kind} = ${kind}, ${supplyHistory.quantity}, 0))`
}

function countOf(kind: SupplyMovementKind) {
  return sql<number>`count(iif(${supplyHistory.kind} = ${kind}, 1, null))`
}

reports.get('/appointments', async (c) => {
  const period = readPeriod(c)

  if (!period) {
    return c.json({ error: 'invalid_period' }, 400)
  }

  const db = createDb(c.env.DB)
  const { start, end } = instantsOf(period)
  const previousStart = new Date(2 * start.getTime() - end.getTime())
  const filter = within(appointment.startsAt, start, end)

  const [rows, [totals], [previous]] = await db.batch([
    db
      .select({
        clientName: client.fullName,
        serviceName: appointment.serviceName,
        professionalName: user.name,
        startsAt: appointment.startsAt,
        status: appointment.status,
      })
      .from(appointment)
      .innerJoin(client, eq(client.id, appointment.clientId))
      .innerJoin(user, eq(user.id, appointment.professionalId))
      .where(filter)
      .orderBy(asc(appointment.startsAt), asc(appointment.id)),
    db
      .select({
        booked: count(),
        done: countStatus('done').as('done'),
        cancelled: countStatus('cancelled').as('cancelled'),
        noShow: countStatus('no_show').as('noShow'),
      })
      .from(appointment)
      .where(filter),
    db
      .select({ previousDone: countStatus('done').as('previousDone') })
      .from(appointment)
      .where(within(appointment.startsAt, previousStart, start)),
  ])

  return c.json({ data: { ...totals, ...previous, rows } })
})

reports.get('/income', async (c) => {
  const period = readPeriod(c)

  if (!period) {
    return c.json({ error: 'invalid_period' }, 400)
  }

  const db = createDb(c.env.DB)
  const { start, end } = instantsOf(period)
  // Un cobro anulado no es un ingreso.
  const filter = and(within(payment.paidAt, start, end), isNull(payment.voidedAt))
  const amount = sql<number>`sum(${paymentLine.amountCents})`.as('amountCents')

  const [rows, methods] = await db.batch([
    db
      .select({
        paidAt: payment.paidAt,
        method: payment.method,
        reference: payment.reference,
        takenByName: payment.takenByName,
        amountCents: amount,
      })
      .from(payment)
      .innerJoin(paymentLine, eq(paymentLine.paymentId, payment.id))
      .where(filter)
      .groupBy(payment.id)
      .orderBy(asc(payment.paidAt), asc(payment.id)),
    db
      .select({ method: payment.method, amountCents: amount })
      .from(payment)
      .innerJoin(paymentLine, eq(paymentLine.paymentId, payment.id))
      .where(filter)
      .groupBy(payment.method)
      .orderBy(desc(amount)),
  ])

  return c.json({ data: { methods, rows } })
})

reports.get('/clients', async (c) => {
  const period = readPeriod(c)

  if (!period) {
    return c.json({ error: 'invalid_period' }, 400)
  }

  const db = createDb(c.env.DB)
  const { start, end } = instantsOf(period)
  const filter = within(client.createdAt, start, end)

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
