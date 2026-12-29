import { Hono } from 'hono'
import { and, asc, eq, gte, isNull, lte } from 'drizzle-orm'
import {
  agendaSettings as agendaSettingsTable,
  calendarException,
  createDb,
  openingRange,
} from '@septima/db'
import {
  DEFAULT_MIN_LEAD_MINUTES,
  DEFAULT_SLOT_MINUTES,
  calendarExceptionSchema,
  scheduleUpdateSchema,
} from '@septima/shared'
import { parseBody } from '../../lib/request'
import { requirePermission } from '../../middleware/session'
import type { AppEnv } from '../../env'
import type { Database } from '@septima/db'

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

/** Cómo late la agenda. Sin fila guardada valen los valores por omisión. */
async function findSettings(db: Database) {
  const [row] = await db
    .select({
      slotMinutes: agendaSettingsTable.slotMinutes,
      minLeadMinutes: agendaSettingsTable.minLeadMinutes,
    })
    .from(agendaSettingsTable)
    .where(eq(agendaSettingsTable.id, SETTINGS_ID))
    .limit(1)

  return row ?? { slotMinutes: DEFAULT_SLOT_MINUTES, minLeadMinutes: DEFAULT_MIN_LEAD_MINUTES }
}

schedule.get('/', requirePermission({ schedule: ['read'] }), async (c) => {
  const db = createDb(c.env.DB)
  const [ranges, settings] = await Promise.all([
    db.select().from(openingRange).orderBy(asc(openingRange.weekday), asc(openingRange.opens)),
    findSettings(db),
  ])

  return c.json({ data: { ranges, settings } })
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

  // Cómo late la agenda es del negocio, así que solo viaja en su ámbito.
  if (!owner && body.data.settings) {
    const current = await findSettings(db)
    const values = {
      slotMinutes: body.data.settings.slotMinutes ?? current.slotMinutes,
      minLeadMinutes: body.data.settings.minLeadMinutes ?? current.minLeadMinutes,
      updatedAt: new Date(),
    }

    statements.push(
      db
        .insert(agendaSettingsTable)
        .values({ id: SETTINGS_ID, ...values })
        .onConflictDoUpdate({ target: agendaSettingsTable.id, set: values }),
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
          gte(calendarException.startsAt, new Date(from)),
          lte(calendarException.startsAt, new Date(to)),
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
  const exception = {
    id: crypto.randomUUID(),
    userId: body.data.userId ?? null,
    kind: body.data.kind,
    startsAt: new Date(body.data.startsAt),
    endsAt: new Date(body.data.endsAt),
    reason: body.data.reason ?? null,
    userName: session.user.name,
  }

  await db.insert(calendarException).values(exception)

  return c.json({ data: exception }, 201)
})

schedule.delete('/exceptions/:id', requirePermission({ schedule: ['update'] }), async (c) => {
  const db = createDb(c.env.DB)
  const id = c.req.param('id')

  await db.delete(calendarException).where(eq(calendarException.id, id))

  return c.body(null, 204)
})
