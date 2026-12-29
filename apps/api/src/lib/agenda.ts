import { and, asc, eq, gt, inArray, lt } from 'drizzle-orm'
import {
  appointment,
  calendarException,
  clinic as clinicTable,
  openingRange,
  user,
} from '@septima/db'
import {
  ACTIVE_APPOINTMENT_STATUS,
  DEFAULT_MIN_ADVANCE_MINUTES,
  DEFAULT_SLOT_MINUTES,
  dayInCostaRica,
} from '@septima/shared'
import { can } from '../permissions'
import type { AppointmentStatus, CalendarExceptionKind, ScheduleSettings } from '@septima/shared'
import type { Authz } from '../permissions'
import type { Database } from '@septima/db'

/**
 * La agenda como instantes: qué ventanas abre cada día, qué las ocupa y sobre
 * qué grilla se ofrecen los turnos. Lo comparten las citas y los horarios, así
 * que las cuentas de fechas viven acá una sola vez.
 */

/**
 * Costa Rica está siempre seis horas detrás de UTC, porque no hay horario de
 * verano. El offset se escribe explícito en cada fecha armada a mano: el Worker
 * corre en UTC, y sin él `2026-12-29T09:00` se leería como las nueve de la
 * mañana del servidor, que son las tres de la madrugada acá.
 */
const LOCAL_OFFSET = '-06:00'

export const MINUTE_MS = 60_000

const DAY_MS = 86_400_000

const SETTINGS_ID = 'clinic'

/** Los días que se pueden pedir de un tirón en la disponibilidad, como en el contrato. */
export const MAX_AVAILABILITY_DAYS = 14

/** Un instante de un día local a una hora del día. */
export function instantAt(day: string, time: string): Date {
  return new Date(`${day}T${time}:00${LOCAL_OFFSET}`)
}

/** El día local de un instante: la fecha que se ve en el panel, no la de UTC. */
export function localDay(instant: Date): string {
  return dayInCostaRica(instant)
}

/** La medianoche local de un día. */
export function dayStart(day: string): Date {
  return new Date(`${day}T00:00:00${LOCAL_OFFSET}`)
}

/**
 * Corre un día de calendario. Se suman 24 horas y no se arma la fecha a mano
 * porque acá no hay horario de verano que haga días de 23 o 25 horas.
 */
export function addDays(day: string, days: number): string {
  return localDay(new Date(dayStart(day).getTime() + days * DAY_MS))
}

/**
 * El día de la semana de una fecha local, con 0 para domingo, que es lo que
 * guarda `openingRange`. A la medianoche local en UTC todavía es el mismo día,
 * así que `getUTCDay` respeta el calendario de acá.
 */
export function weekdayOf(day: string): number {
  return dayStart(day).getUTCDay()
}

/** Si un estado sigue ocupando la agenda: `done` sí, `cancelled` y `no_show` no. */
export function keepsSchedule(status: AppointmentStatus): boolean {
  return ACTIVE_APPOINTMENT_STATUS.some((active) => active === status)
}

export type Interval = { startsAt: Date; endsAt: Date }

/** Un tramo abierto del día con la profesional que lo atiende. */
export type AgendaWindow = Interval & { professionalId: string }

/** Un tramo del horario semanal, del negocio o de una profesional. */
export type AgendaRange = { userId: string | null; weekday: number; opens: string; closes: string }

/** Un cierre, un bloqueo o una apertura, ya como instantes. */
export type AgendaException = Interval & {
  id: string
  userId: string | null
  kind: CalendarExceptionKind
}

/** Lo que hace falta para dibujar un día: cómo late la agenda, sus tramos y sus excepciones. */
export type AgendaSnapshot = {
  settings: AgendaSettings
  ranges: Array<AgendaRange>
  exceptions: Array<AgendaException>
}

/**
 * Cómo late la agenda, que son dos datos del centro: la grilla de los turnos y
 * la anticipación con la que se puede reservar. Van juntos porque la agenda los
 * necesita juntos, aunque cada uno se edite en su pantalla.
 */
export type AgendaSettings = ScheduleSettings & { minAdvanceMinutes: number }

export async function readSettings(db: Database): Promise<AgendaSettings> {
  const [row] = await db
    .select({
      slotMinutes: clinicTable.slotMinutes,
      minAdvanceMinutes: clinicTable.minAdvanceMinutes,
    })
    .from(clinicTable)
    .where(eq(clinicTable.id, SETTINGS_ID))
    .limit(1)

  return (
    row ?? { slotMinutes: DEFAULT_SLOT_MINUTES, minAdvanceMinutes: DEFAULT_MIN_ADVANCE_MINUTES }
  )
}

/**
 * Quiénes atienden: la misma lista que ofrece el catálogo. Una cuenta que solo
 * consulta o deja reseñas no es profesional, y una baneada tampoco.
 */
export async function readProfessionals(db: Database, authz: Authz) {
  const rows = await db
    .select({ id: user.id, name: user.name, role: user.role, banned: user.banned })
    .from(user)
    .orderBy(asc(user.name), asc(user.id))

  return rows
    .filter(
      (row) =>
        !row.banned &&
        (can(authz, row.role, { client: ['update'] }) ||
          can(authz, row.role, { service: ['update'] })),
    )
    .map(({ id, name }) => ({ id, name }))
}

/** El horario semanal entero: el del negocio y el de cada profesional. */
async function readRanges(db: Database): Promise<Array<AgendaRange>> {
  return db
    .select({
      userId: openingRange.userId,
      weekday: openingRange.weekday,
      opens: openingRange.opens,
      closes: openingRange.closes,
    })
    .from(openingRange)
}

/** Las excepciones que tocan una ventana, incluidas las que empiezan antes y siguen. */
async function readExceptions(db: Database, from: Date, to: Date): Promise<Array<AgendaException>> {
  return db
    .select({
      id: calendarException.id,
      userId: calendarException.userId,
      kind: calendarException.kind,
      startsAt: calendarException.startsAt,
      endsAt: calendarException.endsAt,
    })
    .from(calendarException)
    .where(and(lt(calendarException.startsAt, to), gt(calendarException.endsAt, from)))
}

/** Las citas que ocupan la agenda en una ventana. Las canceladas no ocupan nada. */
export async function readOccupied(
  db: Database,
  from: Date,
  to: Date,
): Promise<Array<AgendaWindow>> {
  return db
    .select({
      professionalId: appointment.professionalId,
      startsAt: appointment.startsAt,
      endsAt: appointment.endsAt,
    })
    .from(appointment)
    .where(
      and(
        inArray(appointment.status, [...ACTIVE_APPOINTMENT_STATUS]),
        lt(appointment.startsAt, to),
        gt(appointment.endsAt, from),
      ),
    )
}

/** Lo que se necesita para decidir si un día se puede ofrecer, en un solo viaje a D1. */
export async function readSnapshot(db: Database, from: Date, to: Date): Promise<AgendaSnapshot> {
  const [settings, ranges, exceptions] = await Promise.all([
    readSettings(db),
    readRanges(db),
    readExceptions(db, from, to),
  ])

  return { settings, ranges, exceptions }
}

function clip(interval: Interval, from: Date, to: Date): Interval | null {
  const startsAt = Math.max(interval.startsAt.getTime(), from.getTime())
  const endsAt = Math.min(interval.endsAt.getTime(), to.getTime())

  return startsAt < endsAt ? { startsAt: new Date(startsAt), endsAt: new Date(endsAt) } : null
}

function merge(intervals: Array<Interval>): Array<Interval> {
  const sorted = [...intervals].sort(
    (left, right) => left.startsAt.getTime() - right.startsAt.getTime(),
  )
  const merged: Array<Interval> = []

  for (const interval of sorted) {
    const last = merged.at(-1)

    // Dos tramos que se tocan son uno solo: si no, el mismo turno se ofrecería
    // dos veces al dibujar la grilla.
    if (last && interval.startsAt.getTime() <= last.endsAt.getTime()) {
      if (interval.endsAt.getTime() > last.endsAt.getTime()) {
        last.endsAt = interval.endsAt
      }

      continue
    }

    merged.push({ startsAt: interval.startsAt, endsAt: interval.endsAt })
  }

  return merged
}

function subtract(intervals: Array<Interval>, blocks: Array<Interval>): Array<Interval> {
  let remaining = intervals

  for (const block of blocks) {
    const next: Array<Interval> = []

    for (const interval of remaining) {
      // Lo que no se cruza queda igual; lo que se cruza se parte en dos.
      if (
        block.endsAt.getTime() <= interval.startsAt.getTime() ||
        block.startsAt.getTime() >= interval.endsAt.getTime()
      ) {
        next.push(interval)

        continue
      }

      if (block.startsAt.getTime() > interval.startsAt.getTime()) {
        next.push({ startsAt: interval.startsAt, endsAt: block.startsAt })
      }

      if (block.endsAt.getTime() < interval.endsAt.getTime()) {
        next.push({ startsAt: block.endsAt, endsAt: interval.endsAt })
      }
    }

    remaining = next
  }

  return remaining
}

/** La parte de cada excepción que cae en el día que se está mirando. */
function clipped(exceptions: Array<AgendaException>, from: Date, to: Date): Array<Interval> {
  return exceptions.flatMap((exception) => {
    const interval = clip(exception, from, to)

    return interval ? [interval] : []
  })
}

/**
 * Las ventanas abiertas de un día para cada profesional: sus tramos semanales
 * —o los del negocio si no tiene propios—, más las aperturas extraordinarias y
 * menos los cierres y bloqueos de su ámbito.
 */
export function windowsOnDay(
  snapshot: AgendaSnapshot,
  day: string,
  professionals: ReadonlyArray<{ id: string }>,
): Array<AgendaWindow> {
  const weekday = weekdayOf(day)
  const from = dayStart(day)
  const to = dayStart(addDays(day, 1))
  const windows: Array<AgendaWindow> = []

  for (const professional of professionals) {
    const own = snapshot.ranges.filter((range) => range.userId === professional.id)
    // Sin horario propio se atiende el del negocio; con uno propio no se hereda,
    // ni siquiera el día que la profesional dejó fuera de su semana.
    const week = own.length > 0 ? own : snapshot.ranges.filter((range) => range.userId === null)
    // Las excepciones sin dueña son del negocio y valen para todas.
    const scope = snapshot.exceptions.filter(
      (exception) => exception.userId === null || exception.userId === professional.id,
    )
    const opens = week
      .filter((range) => range.weekday === weekday)
      .map((range) => ({
        startsAt: instantAt(day, range.opens),
        endsAt: instantAt(day, range.closes),
      }))
    const extra = clipped(
      scope.filter((exception) => exception.kind === 'open'),
      from,
      to,
    )
    // Un día cerrado y un bloqueo recortan lo que el horario abre, así que el
    // cierre gana sobre una apertura extraordinaria del mismo tramo.
    const closed = clipped(
      scope.filter((exception) => exception.kind !== 'open'),
      from,
      to,
    )

    for (const interval of subtract(merge([...opens, ...extra]), closed)) {
      windows.push({ professionalId: professional.id, ...interval })
    }
  }

  return windows
}

/** Las ventanas de varios días seguidos, que es lo que dibuja la agenda. */
export function windowsOver(
  snapshot: AgendaSnapshot,
  days: ReadonlyArray<string>,
  professionals: ReadonlyArray<{ id: string }>,
): Array<AgendaWindow> {
  return days.flatMap((day) => windowsOnDay(snapshot, day, professionals))
}

/** Si el inicio cae dentro de una ventana abierta. */
export function inside(windows: ReadonlyArray<AgendaWindow>, startsAt: Date): boolean {
  return windows.some(
    (window) =>
      startsAt.getTime() >= window.startsAt.getTime() &&
      startsAt.getTime() < window.endsAt.getTime(),
  )
}

/**
 * Lo que ocupa la agenda: las citas activas y los bloqueos. Un bloqueo sin
 * dueña vale para todas, así que se repite una vez por profesional: el panel
 * dibuja el tramo de cada una por separado.
 */
export function busyOf(
  occupied: ReadonlyArray<AgendaWindow>,
  blocks: ReadonlyArray<AgendaException>,
  professionals: ReadonlyArray<{ id: string }>,
): Array<AgendaWindow> {
  const wanted = new Set(professionals.map((professional) => professional.id))
  // Preguntar por una profesional es preguntar por su agenda: lo de las demás
  // no ocupa su día.
  const own = occupied.filter((item) => wanted.has(item.professionalId))
  const blocked = blocks.flatMap((block) =>
    (block.userId ? [{ id: block.userId }] : professionals)
      .filter((professional) => wanted.has(professional.id))
      .map((professional) => ({
        professionalId: professional.id,
        startsAt: block.startsAt,
        endsAt: block.endsAt,
      })),
  )

  return [...own, ...blocked].sort(
    (left, right) => left.startsAt.getTime() - right.startsAt.getTime(),
  )
}

export type StartViolation = 'outside_schedule' | 'too_soon' | 'override_required'

export type StartRequest = {
  snapshot: AgendaSnapshot
  professionalId: string
  startsAt: Date
  /** El final de la cita: no alcanza con que el inicio caiga en la ventana. */
  endsAt: Date
  /** Si la sesión tiene `appointment:override`, que es lo único que abre la excepción. */
  mayOverride: boolean
  override?: boolean | undefined
  now?: Date
}

/**
 * Qué impide empezar una cita en ese instante. La anticipación mínima se
 * revisa primero porque es la que más se equivoca al cargar una cita del mismo
 * día. Con el permiso de excepción la cita pasa, pero solo si el cuerpo lo pide
 * explícitamente: agendar fuera de horario no puede salir de un descuido.
 */
export function startViolation({
  snapshot,
  professionalId,
  startsAt,
  endsAt,
  mayOverride,
  override = false,
  now = new Date(),
}: StartRequest): StartViolation | null {
  const allowed = (violation: StartViolation): StartViolation | null => {
    // Sin la excepción, lo que manda es el motivo; con ella, que se haya pedido.
    if (!mayOverride) {
      return violation
    }

    return override ? null : 'override_required'
  }

  const limit = now.getTime() + snapshot.settings.minAdvanceMinutes * MINUTE_MS

  if (startsAt.getTime() < limit) {
    return allowed('too_soon')
  }

  const windows = windowsOnDay(snapshot, localDay(startsAt), [{ id: professionalId }])
  // La cita ocupa hasta su final: una de una hora a las 16:30 con cierre a las
  // 17:00 no entra, aunque su inicio sí.
  const fits = windows.some(
    (window) =>
      startsAt.getTime() >= window.startsAt.getTime() &&
      endsAt.getTime() <= window.endsAt.getTime(),
  )

  return fits ? null : allowed('outside_schedule')
}

/** Los inicios de los tramos de agenda que toca una cita, empezando en su inicio. */
export function slotsOf(startsAt: Date, endsAt: Date, slotMinutes: number): Array<Date> {
  const slots: Array<Date> = []

  for (let time = startsAt.getTime(); time < endsAt.getTime(); time += slotMinutes * MINUTE_MS) {
    slots.push(new Date(time))
  }

  return slots
}

/**
 * La llave de `agendaSlot` es la que impide dos cosas a la misma hora. Cuando
 * choca, D1 deshace el lote entero y avisa con el nombre de la tabla, que es lo
 * que distingue este choque de cualquier otro índice único.
 */
export function slotTaken(error: unknown): boolean {
  const message = String(error) + (error instanceof Error ? String(error.cause) : '')

  return /UNIQUE constraint failed: agendaSlot/i.test(message)
}
