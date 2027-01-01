import { Hono } from 'hono'
import { and, asc, eq, gt, lt } from 'drizzle-orm'
import { z } from 'zod'
import {
  agendaSlot,
  appointment,
  client,
  createDb,
  service,
  serviceProfessional,
  user,
} from '@septima/db'
import { appointmentCreateSchema, appointmentUpdateSchema } from '@septima/shared'
import type { AppointmentRow, AppointmentStatus } from '@septima/shared'
import {
  MAX_AVAILABILITY_DAYS,
  MINUTE_MS,
  addDays,
  busyOf,
  dayStart,
  keepsSchedule,
  localDay,
  readOccupied,
  readProfessionals,
  readSnapshot,
  slotTaken,
  slotsOf,
  startViolation,
  windowsOver,
} from '../../lib/agenda'
import type { AgendaWindow } from '../../lib/agenda'
import { parseBody } from '../../lib/request'
import { requirePermission } from '../../middleware/session'
import { can } from '../../permissions'
import type { AppEnv } from '../../env'
import type { Database } from '@septima/db'

/**
 * Las citas del salón. Cada una guarda la copia del servicio que se vendió y
 * ocupa sus tramos de la agenda en el mismo lote, así el horario no se puede
 * llenar dos veces a la misma hora ni por dos pedidos a la vez.
 *
 * La disponibilidad la arma esta misma ruta: las ventanas abiertas del día y lo
 * que ya está ocupado, para que el panel no repita las cuentas del horario.
 */
export const appointments = new Hono<AppEnv>()

const instant = z.iso.datetime({ offset: true })

/** La ventana que se dibuja o el historial de una clienta, que no necesita fechas. */
const appointmentQuerySchema = z
  .object({
    from: instant.optional(),
    to: instant.optional(),
    professionalId: z.string().min(1).max(128).optional(),
    clientId: z.string().min(1).max(128).optional(),
  })
  .refine(({ from, to, clientId }) => (from && to) || (clientId && !from && !to))

/** El día desde el que se ofrece y cuántos días se miran de un tirón. */
const availabilityQuerySchema = z.object({
  from: z.iso.date(),
  days: z.coerce.number().int().min(1).max(MAX_AVAILABILITY_DAYS).default(1),
  professionalId: z.string().min(1).max(128).optional(),
})

const rowShape = {
  id: appointment.id,
  clientId: appointment.clientId,
  serviceId: appointment.serviceId,
  professionalId: appointment.professionalId,
  startsAt: appointment.startsAt,
  endsAt: appointment.endsAt,
  status: appointment.status,
  notes: appointment.notes,
  serviceName: appointment.serviceName,
  durationMinutes: appointment.durationMinutes,
  priceCents: appointment.priceCents,
  userName: appointment.userName,
  clientName: client.fullName,
  professionalName: user.name,
}

/** Una cita con los nombres que el panel necesita para dibujarla sin cruzar tablas. */
type StoredAppointment = {
  id: string
  clientId: string
  serviceId: string
  professionalId: string
  startsAt: Date
  endsAt: Date
  status: AppointmentStatus
  notes: string | null
  serviceName: string
  durationMinutes: number
  priceCents: number
  userName: string
  clientName: string
  professionalName: string
}

type Statement = Parameters<Database['batch']>[0][number]

function selectRows(db: Database) {
  return db
    .select(rowShape)
    .from(appointment)
    .innerJoin(client, eq(client.id, appointment.clientId))
    .innerJoin(user, eq(user.id, appointment.professionalId))
}

/** Las fechas viajan como instantes ISO, igual que el resto del contrato. */
function toRow(row: StoredAppointment): AppointmentRow {
  return { ...row, startsAt: row.startsAt.toISOString(), endsAt: row.endsAt.toISOString() }
}

function toWindow({ professionalId, startsAt, endsAt }: AgendaWindow) {
  return { professionalId, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }
}

/** Un lote de D1 pide al menos dos enunciados; uno solo se ejecuta suelto. */
async function runBatch(db: Database, statements: Array<Statement>) {
  const [first, ...rest] = statements

  await (rest.length === 0 ? first : db.batch([first, ...rest]))
}

appointments.get('/', requirePermission({ appointment: ['read'] }), async (c) => {
  const query = appointmentQuerySchema.safeParse(c.req.query())

  if (!query.success) {
    return c.json({ error: 'invalid_range' }, 400)
  }

  const { from, to, professionalId, clientId } = query.data
  const db = createDb(c.env.DB)

  // La ventana se cruza y no se contiene: una cita que empezó antes de `from` y
  // sigue en curso también se dibuja, porque el día no empieza de cero.
  const rows = await selectRows(db)
    .where(
      and(
        to ? lt(appointment.startsAt, new Date(to)) : undefined,
        from ? gt(appointment.endsAt, new Date(from)) : undefined,
        clientId ? eq(appointment.clientId, clientId) : undefined,
        professionalId ? eq(appointment.professionalId, professionalId) : undefined,
      ),
    )
    .orderBy(asc(appointment.startsAt), asc(appointment.id))

  return c.json({ data: rows.map(toRow) })
})

appointments.get('/availability', requirePermission({ appointment: ['read'] }), async (c) => {
  const query = availabilityQuerySchema.safeParse(c.req.query())

  if (!query.success) {
    return c.json({ error: 'invalid_range' }, 400)
  }

  const { from, days, professionalId } = query.data
  const db = createDb(c.env.DB)
  const first = dayStart(from)
  const after = dayStart(addDays(from, days))

  const professionals = await readProfessionals(db, c.get('authz'))
  // Sin profesional se ofrecen todas: el panel elige a quién preguntarle para
  // mostrar los turnos de una sola.
  const scope = professionalId
    ? professionals.filter((professional) => professional.id === professionalId)
    : professionals

  const [snapshot, occupied] = await Promise.all([
    readSnapshot(db, first, after),
    readOccupied(db, first, after),
  ])

  const calendar = Array.from({ length: days }, (_, index) => addDays(from, index))
  const windows = windowsOver(snapshot, calendar, scope)
  const busy = busyOf(
    occupied,
    snapshot.exceptions.filter((exception) => exception.kind === 'block'),
    scope,
  )

  return c.json({ data: { windows: windows.map(toWindow), busy: busy.map(toWindow) } })
})

appointments.post('/', requirePermission({ appointment: ['create'] }), async (c) => {
  const session = c.get('session')
  const body = await parseBody(c, appointmentCreateSchema)

  if (!body.ok) {
    return body.response
  }

  if (!session) {
    return c.json({ error: 'unauthorized' }, 401)
  }

  const db = createDb(c.env.DB)
  const authz = c.get('authz')
  const startsAt = new Date(body.data.startsAt)
  const day = localDay(startsAt)

  // Todo lo que decide la cita viaja en un solo viaje a D1.
  const [clients, services, offers, professionals, snapshot] = await Promise.all([
    db.select().from(client).where(eq(client.id, body.data.clientId)).limit(1),
    db.select().from(service).where(eq(service.id, body.data.serviceId)).limit(1),
    db
      .select()
      .from(serviceProfessional)
      .where(
        and(
          eq(serviceProfessional.serviceId, body.data.serviceId),
          eq(serviceProfessional.userId, body.data.professionalId),
        ),
      )
      .limit(1),
    readProfessionals(db, authz),
    readSnapshot(db, dayStart(day), dayStart(addDays(day, 1))),
  ])

  const [clientRow] = clients
  const [serviceRow] = services
  const professional = professionals.find((row) => row.id === body.data.professionalId)

  // Una clienta, un servicio o una profesional que no existen es lo mismo para
  // quien pregunta: el dato no está. Un servicio archivado sigue existiendo y
  // se puede agendar, porque las citas apuntan a él.
  if (!clientRow || !serviceRow || !professional) {
    return c.json({ error: 'not_found' }, 404)
  }

  // El catálogo es el que dice quién atiende qué: no se ofrece un servicio que
  // la profesional no tiene habilitado, aunque el panel lo haya listado.
  if (offers.length === 0) {
    return c.json({ error: 'service_not_offered' }, 400)
  }

  const endsAt = new Date(startsAt.getTime() + serviceRow.durationMinutes * MINUTE_MS)
  const violation = startViolation({
    snapshot,
    professionalId: professional.id,
    startsAt,
    endsAt,
    mayOverride: can(authz, session.user.role, { appointment: ['override'] }),
    override: body.data.override,
  })

  if (violation) {
    return c.json({ error: violation }, 400)
  }

  const id = crypto.randomUUID()
  const record = {
    id,
    clientId: clientRow.id,
    serviceId: serviceRow.id,
    professionalId: professional.id,
    startsAt,
    endsAt,
    status: 'scheduled' as AppointmentStatus,
    notes: body.data.notes ?? null,
    serviceName: serviceRow.name,
    durationMinutes: serviceRow.durationMinutes,
    priceCents: serviceRow.priceCents,
    userName: session.user.name,
  }

  // La cita y sus tramos entran juntos: si alguno ya está ocupado, la llave de
  // `agendaSlot` aborta el lote y no queda media cita agendada. No hace falta
  // leer antes para chequear: entre la lectura y la escritura cabe otra cita.
  const statements: Array<Statement> = [db.insert(appointment).values(record)]
  const slots = slotsOf(startsAt, endsAt, snapshot.settings.slotMinutes)

  if (slots.length > 0) {
    statements.push(
      db.insert(agendaSlot).values(
        slots.map((slot) => ({
          professionalId: professional.id,
          startsAt: slot,
          appointmentId: id,
        })),
      ),
    )
  }

  try {
    await runBatch(db, statements)
  } catch (error) {
    if (slotTaken(error)) {
      return c.json({ error: 'slot_taken' }, 409)
    }

    throw error
  }

  return c.json(
    {
      data: toRow({
        ...record,
        clientName: clientRow.fullName,
        professionalName: professional.name,
      }),
    },
    201,
  )
})

appointments.patch('/:id', requirePermission({ appointment: ['update'] }), async (c) => {
  const session = c.get('session')
  const body = await parseBody(c, appointmentUpdateSchema)

  if (!body.ok) {
    return body.response
  }

  if (!session) {
    return c.json({ error: 'unauthorized' }, 401)
  }

  const db = createDb(c.env.DB)
  const authz = c.get('authz')
  const id = c.req.param('id')
  const [current] = await db.select().from(appointment).where(eq(appointment.id, id)).limit(1)

  if (!current) {
    return c.json({ error: 'not_found' }, 404)
  }

  const professionalId = body.data.professionalId ?? current.professionalId
  const startsAt = body.data.startsAt ? new Date(body.data.startsAt) : current.startsAt
  const status = body.data.status ?? current.status
  const occupies = keepsSchedule(status)
  const occupied = keepsSchedule(current.status)
  const moved =
    professionalId !== current.professionalId || startsAt.getTime() !== current.startsAt.getTime()

  // Los tramos se escriben solo cuando la cita ocupa otra cosa: moverla, o
  // revivirla después de cancelarla. Cambiar una nota no toca la agenda.
  const rewrites = occupies && (!occupied || moved)
  const frees = occupied && !occupies
  // El servicio no se cambia al reprogramar, así que la duración es la copia que
  // ya tiene la cita.
  const endsAt = new Date(startsAt.getTime() + current.durationMinutes * MINUTE_MS)
  let slots: Array<Date> = []

  if (rewrites) {
    const day = localDay(startsAt)
    const [professionals, snapshot, offers] = await Promise.all([
      readProfessionals(db, authz),
      readSnapshot(db, dayStart(day), dayStart(addDays(day, 1))),
      db
        .select()
        .from(serviceProfessional)
        .where(
          and(
            eq(serviceProfessional.serviceId, current.serviceId),
            eq(serviceProfessional.userId, professionalId),
          ),
        )
        .limit(1),
    ])
    const professional = professionals.find((row) => row.id === professionalId)

    if (!professional) {
      return c.json({ error: 'not_found' }, 404)
    }

    if (offers.length === 0) {
      return c.json({ error: 'service_not_offered' }, 400)
    }

    // Mover la cita es agendar de nuevo, así que valen la anticipación y la
    // ventana con la misma excepción que al crearla. Revivir una cita que no se
    // movió no pasa por acá: corregir el estado de ayer es rutina, y su horario
    // ya se ganó el día que se agendó.
    if (moved) {
      const violation = startViolation({
        snapshot,
        professionalId: professional.id,
        startsAt,
        endsAt,
        mayOverride: can(authz, session.user.role, { appointment: ['override'] }),
        override: body.data.override ?? false,
      })

      if (violation) {
        return c.json({ error: violation }, 400)
      }
    }

    slots = slotsOf(startsAt, endsAt, snapshot.settings.slotMinutes)
  }

  const statements: Array<Statement> = []

  // Cancelar libera los tramos pero conserva la cita: lo que se cobró y lo que
  // pasó siguen ahí.
  if (rewrites || frees) {
    statements.push(db.delete(agendaSlot).where(eq(agendaSlot.appointmentId, id)))
  }

  statements.push(
    db
      .update(appointment)
      .set({
        status,
        notes: body.data.notes === undefined ? current.notes : body.data.notes,
        professionalId,
        startsAt,
        endsAt,
        updatedAt: new Date(),
      })
      .where(eq(appointment.id, id)),
  )

  if (slots.length > 0) {
    statements.push(
      db.insert(agendaSlot).values(
        slots.map((slot) => ({
          professionalId,
          startsAt: slot,
          appointmentId: id,
        })),
      ),
    )
  }

  try {
    await runBatch(db, statements)
  } catch (error) {
    if (slotTaken(error)) {
      return c.json({ error: 'slot_taken' }, 409)
    }

    throw error
  }

  const [updated] = await selectRows(db).where(eq(appointment.id, id)).limit(1)

  if (!updated) {
    return c.json({ error: 'not_found' }, 404)
  }

  return c.json({ data: toRow(updated) })
})
