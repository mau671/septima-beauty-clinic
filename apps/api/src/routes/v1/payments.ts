import { Hono } from 'hono'
import { and, desc, eq, gte, inArray, isNull, lte, sql } from 'drizzle-orm'
import { z } from 'zod'
import { appointment, createDb, payment, paymentLine } from '@septima/db'
import { paymentCreateSchema, paymentVoidSchema } from '@septima/shared'
import type { PaymentRow } from '@septima/shared'
import { parseBody } from '../../lib/request'
import { requirePermission } from '../../middleware/session'
import type { AppEnv } from '../../env'

/**
 * Los cobros y su detalle. El cobro no guarda su total: sale de sumar las
 * líneas, así no hay dos verdades que se puedan separar.
 *
 * Las líneas son lo que permite cobrar en partes, una seña y después el resto
 * de la misma cita, o una cita junto con algo de mostrador. Por eso acá nadie
 * compara montos contra el precio de la cita: lo que se cobró es lo que dice la
 * línea.
 */
export const payments = new Hono<AppEnv>()

const instant = z.iso.datetime({ offset: true })

/** La ventana de cobros. Las fechas son instantes, como el resto del contrato. */
const paymentQuerySchema = z.object({
  from: instant,
  to: instant,
  appointmentId: z.string().min(1).max(128).optional(),
})

type PaymentRecord = typeof payment.$inferSelect
type PaymentLineRecord = typeof paymentLine.$inferSelect

/** La fila del contrato: las fechas en ISO y el total sumado al vuelo. */
function toRow(record: PaymentRecord, lines: ReadonlyArray<PaymentLineRecord>): PaymentRow {
  return {
    id: record.id,
    method: record.method,
    reference: record.reference,
    paidAt: record.paidAt.toISOString(),
    notes: record.notes,
    takenById: record.takenById,
    takenByName: record.takenByName,
    voidedAt: record.voidedAt?.toISOString() ?? null,
    voidedReason: record.voidedReason,
    totalCents: lines.reduce((total, line) => total + line.amountCents, 0),
    lines: lines.map((line) => ({
      id: line.id,
      appointmentId: line.appointmentId,
      concept: line.concept,
      amountCents: line.amountCents,
    })),
  }
}

payments.get('/', requirePermission({ payment: ['read'] }), async (c) => {
  const query = paymentQuerySchema.safeParse(c.req.query())

  if (!query.success) {
    return c.json({ error: 'invalid_range' }, 400)
  }

  const { from, to, appointmentId } = query.data
  const db = createDb(c.env.DB)

  // Con una cita se buscan los cobros que la tocaron, pero cada cobro viaja con
  // todas sus líneas: la seña y el resto son dos cobros, no dos mitades de uno.
  const filter = and(
    gte(payment.paidAt, new Date(from)),
    lte(payment.paidAt, new Date(to)),
    appointmentId
      ? inArray(
          payment.id,
          db
            .select({ paymentId: paymentLine.paymentId })
            .from(paymentLine)
            .where(eq(paymentLine.appointmentId, appointmentId)),
        )
      : undefined,
  )

  // Las líneas se piden por la misma selección de cobros, así la condición del
  // filtro no se repite y las dos consultas viajan en un solo lote a D1.
  const [rows, lines] = await db.batch([
    db.select().from(payment).where(filter).orderBy(desc(payment.paidAt), desc(payment.createdAt)),
    db
      .select()
      .from(paymentLine)
      .where(
        inArray(paymentLine.paymentId, db.select({ id: payment.id }).from(payment).where(filter)),
      )
      // Por `rowid` las líneas quedan en el orden en que se cobraron, que es el
      // que el panel muestra.
      .orderBy(sql`rowid`),
  ])

  const byPayment = new Map<string, Array<PaymentLineRecord>>()

  for (const line of lines) {
    const own = byPayment.get(line.paymentId) ?? []
    own.push(line)
    byPayment.set(line.paymentId, own)
  }

  return c.json({ data: rows.map((row) => toRow(row, byPayment.get(row.id) ?? [])) })
})

payments.post('/', requirePermission({ payment: ['create'] }), async (c) => {
  const session = c.get('session')
  const body = await parseBody(c, paymentCreateSchema)

  if (!body.ok) {
    return body.response
  }

  if (!session) {
    return c.json({ error: 'unauthorized' }, 401)
  }

  const db = createDb(c.env.DB)
  const cited = [
    ...new Set(body.data.lines.flatMap((line) => (line.appointmentId ? [line.appointmentId] : []))),
  ]
  const known =
    cited.length === 0
      ? []
      : await db
          .select({ id: appointment.id })
          .from(appointment)
          .where(inArray(appointment.id, cited))

  if (known.length !== cited.length) {
    return c.json({ error: 'unknown_appointment' }, 400)
  }

  const id = crypto.randomUUID()
  const lines = body.data.lines.map((line) => ({
    id: crypto.randomUUID(),
    paymentId: id,
    appointmentId: line.appointmentId ?? null,
    concept: line.concept ?? null,
    amountCents: line.amountCents,
  }))

  // El cobro y sus líneas van en un solo lote: un cobro sin líneas no suma nada,
  // y D1 deshace el lote entero si una de las dos escrituras falla.
  const [[created], stored] = await db.batch([
    db
      .insert(payment)
      .values({
        id,
        method: body.data.method,
        reference: body.data.reference ?? null,
        paidAt: new Date(body.data.paidAt),
        notes: body.data.notes ?? null,
        takenById: session.user.id,
        takenByName: session.user.name,
      })
      .returning(),
    db.insert(paymentLine).values(lines).returning(),
  ])

  return c.json({ data: toRow(created, stored) }, 201)
})

payments.post('/:id/void', requirePermission({ payment: ['void'] }), async (c) => {
  const body = await parseBody(c, paymentVoidSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const id = c.req.param('id')
  const [current] = await db.select().from(payment).where(eq(payment.id, id)).limit(1)

  if (!current) {
    return c.json({ error: 'not_found' }, 404)
  }

  if (current.voidedAt) {
    return c.json({ error: 'already_voided' }, 409)
  }

  // Anular es escribir la marca, nunca borrar: la cita sigue apuntando al cobro
  // y el historial conserva lo que entró. El filtro de `voidedAt` nulo hace que
  // dos anulaciones a la vez no dejen el motivo de la segunda.
  const [[voided], lines] = await db.batch([
    db
      .update(payment)
      .set({ voidedAt: new Date(), voidedReason: body.data.reason })
      .where(and(eq(payment.id, id), isNull(payment.voidedAt)))
      .returning(),
    db
      .select()
      .from(paymentLine)
      .where(eq(paymentLine.paymentId, id))
      .orderBy(sql`rowid`),
  ])

  if (!voided) {
    return c.json({ error: 'already_voided' }, 409)
  }

  return c.json({ data: toRow(voided, lines) })
})
