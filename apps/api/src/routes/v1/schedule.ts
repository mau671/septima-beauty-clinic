import { Hono } from 'hono'
import { and, asc, eq, gt, isNull, lt } from 'drizzle-orm'
import {
  agendaSlot,
  calendarException,
  clinic as clinicTable,
  createDb,
  openingRange,
  user,
} from '@septima/db'
import {
  DEFAULT_SLOT_MINUTES,
  calendarExceptionSchema,
  scheduleUpdateSchema,
} from '@septima/shared'
import { readProfessionals, slotTaken, slotsOf } from '../../lib/agenda'
import { parseBody } from '../../lib/request'
import { requirePermission } from '../../middleware/session'
import type { AppEnv } from '../../env'
import type { Database } from '@septima/db'
import type { ScheduleSettings } from '@septima/shared'

/**
 * El horario de atención y lo que se sale de él. Los tramos semanales se
 * guardan por ámbito: sin dueña son los del negocio y los publica el sitio, con
 * dueña son los de esa profesional y no los hereda.
 *
 * Las excepciones son fechas sueltas: un día cerrado, un tramo bloqueado o una
 * apertura que el horario no tiene, que es la que permite atender a las 8
 * aunque se abra a las 9.
 */
export const schedule = new Hono<AppEnv>()

const SETTINGS_ID = 'clinic'

/**
 * Cada cuánto puede empezar un turno. Vive en la fila del centro, junto a las
 * políticas de cita, y acá solo se lee y se escribe ese dato.
 */
async function findSettings(db: Database): Promise<ScheduleSettings> {
  const [row] = await db
    .select({ slotMinutes: clinicTable.slotMinutes })
    .from(clinicTable)
    .where(eq(clinicTable.id, SETTINGS_ID))
    .limit(1)

  return row ?? { slotMinutes: DEFAULT_SLOT_MINUTES }
}

schedule.get('/', requirePermission({ schedule: ['read'] }), async (c) => {
  const db = createDb(c.env.DB)
  const [ranges, settings] = await Promise.all([
    db.select().from(openingRange).orderBy(asc(openingRange.weekday), asc(openingRange.opens)),
    findSettings(db),
  ])

  return c.json({ data: { ranges, settings } })
})

/** El horario del negocio, que es público: el sitio lo muestra sin sesión. */
schedule.get('/hours', async (c) => {
  const hours = await createDb(c.env.DB)
    .select({
      day: openingRange.weekday,
      opens: openingRange.opens,
      closes: openingRange.closes,
    })
    .from(openingRange)
    .where(isNull(openingRange.userId))
    .orderBy(asc(openingRange.weekday), asc(openingRange.opens))

  return c.json({ data: hours })
})

/** Reemplaza el horario de un ámbito en un solo lote: o queda la semana nueva o la vieja. */
schedule.put('/', requirePermission({ schedule: ['update'] }), async (c) => {
  const body = await parseBody(c, scheduleUpdateSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)
  const owner = body.data.userId ?? null
  const scope = owner ? eq(openingRange.userId, owner) : isNull(openingRange.userId)
  const rows = body.data.ranges.map((range) => ({
    id: crypto.randomUUID(),
    userId: owner,
    weekday: range.weekday,
    opens: range.opens,
    closes: range.closes,
  }))

  const remove = db.delete(openingRange).where(scope)
  const statements: Array<Parameters<Database['batch']>[0][number]> =
    rows.length === 0 ? [remove] : [remove, db.insert(openingRange).values(rows)]

  // La grilla de los turnos es del negocio, así que solo viaja en su ámbito.
  if (!owner && body.data.settings?.slotMinutes) {
    statements.push(
      db
        .update(clinicTable)
        .set({ slotMinutes: body.data.settings.slotMinutes, updatedAt: new Date() })
        .where(eq(clinicTable.id, SETTINGS_ID)),
    )
  }

  // Un solo enunciado se ejecuta solo; el lote pide al menos dos.
  const [first, ...rest] = statements
  await (rest.length === 0 ? first : db.batch([first, ...rest]))

  return c.json({ data: { ...body.data, userId: owner } })
})

/** Las excepciones de una ventana, para dibujar la agenda de esos días. */
schedule.get('/exceptions', requirePermission({ schedule: ['read'] }), async (c) => {
  const from = c.req.query('from')
  const to = c.req.query('to')
  const db = createDb(c.env.DB)
  const window =
    from && to
      ? and(
          lt(calendarException.startsAt, new Date(to)),
          gt(calendarException.endsAt, new Date(from)),
        )
      : undefined
  const exceptions = await db
    .select()
    .from(calendarException)
    .where(window)
    .orderBy(asc(calendarException.startsAt))

  return c.json({ data: exceptions })
})

schedule.post('/exceptions', requirePermission({ schedule: ['update'] }), async (c) => {
  const session = c.get('session')

  if (!session) {
    return c.json({ error: 'unauthorized' }, 401)
  }

  const body = await parseBody(c, calendarExceptionSchema)

  if (!body.ok) {
    return body.response
  }

  const db = createDb(c.env.DB)

  if (body.data.userId) {
    const [owner] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, body.data.userId))
      .limit(1)

    if (!owner) {
      return c.json({ error: 'not_found' }, 404)
    }
  }

  const exception = {
    id: crypto.randomUUID(),
    userId: body.data.userId ?? null,
    kind: body.data.kind,
    startsAt: new Date(body.data.startsAt),
    endsAt: new Date(body.data.endsAt),
    reason: body.data.reason ?? null,
    userName: session.user.name,
  }
  const statements: Array<Parameters<Database['batch']>[0][number]> = [
    db.insert(calendarException).values(exception),
  ]

  /*
   * Un bloqueo ocupa la agenda igual que una cita, y sus tramos son los que
   * impiden que alguien agende encima. Van en el mismo lote que la excepción
   * para que no quede un bloqueo sin tramos; un bloqueo sin dueña vale para
   * todas, así que ocupa el tramo de cada profesional.
   */
  if (exception.kind === 'block') {
    const [settings, professionals] = await Promise.all([
      findSettings(db),
      readProfessionals(db, c.get('authz')),
    ])
    const scope = exception.userId ? [{ id: exception.userId }] : professionals
    const slots = scope.flatMap((professional) =>
      slotsOf(exception.startsAt, exception.endsAt, settings.slotMinutes).map((startsAt) => ({
        professionalId: professional.id,
        startsAt,
        exceptionId: exception.id,
      })),
    )

    if (slots.length > 0) {
      statements.push(db.insert(agendaSlot).values(slots))
    }
  }

  const [first, ...rest] = statements

  try {
    await (rest.length === 0 ? first : db.batch([first, ...rest]))
  } catch (error) {
    // El tramo ya estaba ocupado por una cita o por otro bloqueo.
    if (slotTaken(error)) {
      return c.json({ error: 'slot_taken' }, 409)
    }

    throw error
  }

  return c.json({ data: exception }, 201)
})

schedule.delete('/exceptions/:id', requirePermission({ schedule: ['update'] }), async (c) => {
  const db = createDb(c.env.DB)
  const id = c.req.param('id')

  // Los tramos del bloqueo se van solos: D1 corre con las claves foráneas
  // encendidas y la de `agendaSlot.exceptionId` borra en cascada.
  await db.delete(calendarException).where(eq(calendarException.id, id))

  return c.body(null, 204)
})
