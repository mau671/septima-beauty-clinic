import { dayInCostaRica } from '@septima/shared'
import type {
  AppointmentRow,
  AppointmentStatus,
  CalendarExceptionKind,
  OpeningRangeRow,
} from '@septima/shared'

/**
 * La aritmética de la agenda.
 *
 * El día del panel es el de Costa Rica, igual que en la API y en los cobros: se
 * escribe `2026-12-29` y no cambia con el huso de quien abra la pantalla. Los
 * instantes que viajan a la API salen de ese día con el desplazamiento del
 * negocio, que no tiene horario de verano, así que un día son siempre 24 horas
 * y la grilla puede contar en minutos desde la medianoche sin sorpresas.
 */

/** El desplazamiento de Costa Rica. La API guarda el día local así. */
const OFFSET = '-06:00'
const MINUTES_IN_DAY = 1440

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: 'Agendada',
  confirmed: 'Confirmada',
  done: 'Atendida',
  cancelled: 'Cancelada',
  no_show: 'No vino',
}

/** Los minutos desde la medianoche de un día. La unidad de toda la grilla. */
export type MinuteRange = { start: number; end: number }

/** Un tramo del calendario que no es una cita: un cierre, un bloqueo, una apertura. */
export type CalendarSpan = {
  id: string
  kind: CalendarExceptionKind
  start: number
  end: number
  reason: string | null
  ownerName: string
}

/** El día de Costa Rica de un instante, `2026-12-29`. */
export function localDay(date: Date): string {
  return dayInCostaRica(date)
}

export function today(): string {
  return localDay(new Date())
}

/** Corre un día de calendario sin que el huso mueva la fecha. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

export function isDayKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
}

/** El día de la semana con 0 para domingo, que es lo que guarda el horario. */
export function weekdayOf(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay()
}

/** El lunes de la semana de un día, que es como se lee la agenda acá. */
export function startOfWeek(day: string): string {
  return addDays(day, -((weekdayOf(day) + 6) % 7))
}

export function weekDays(anchor: string): Array<string> {
  const monday = startOfWeek(anchor)

  return Array.from({ length: 7 }, (_, index) => addDays(monday, index))
}

/** La medianoche local de un día, como instante. */
export function startOfDay(day: string): Date {
  return new Date(`${day}T00:00:00${OFFSET}`)
}

/** El instante de un día a una altura dada de la grilla. */
export function atMinutes(day: string, minutes: number): Date {
  return new Date(`${day}T${formatTime(minutes)}:00${OFFSET}`)
}

/** Los minutos del día que corren ahora, en el reloj del negocio. */
export function nowMinutes(): number {
  return minutesOfDay(new Date())
}

/** Los minutos del día de un instante, en el reloj del negocio. */
export function minutesOfDay(instant: string | Date): number {
  const date = new Date(instant)

  // `en-GB` con hora de 24 y sin zona propia: `HH:MM` del huso del negocio.
  const clock = CLOCK.format(date)
  const [hours = '0', minutes = '0'] = clock.split(':')

  return Number(hours) * 60 + Number(minutes)
}

/** El día de Costa Rica de un instante al que hay que ubicar en una columna. */
export function dayOfInstant(instant: string | Date): string {
  return localDay(new Date(instant))
}

export function snapDown(minutes: number, step: number): number {
  return Math.floor(minutes / step) * step
}

export function snapUp(minutes: number, step: number): number {
  return Math.ceil(minutes / step) * step
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/** `09:15`, el reloj del día que se mira. */
export function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60) % 24
  const rest = Math.round(minutes) % 60

  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

export function formatRange(start: number, end: number): string {
  return `${formatTime(start)} a ${formatTime(end)}`
}

const CLOCK = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Costa_Rica',
})

/*
 * Los nombres se leen con el día a mediodía en UTC y el formateador en UTC: así
 * el texto habla del mismo día que la clave, en cualquier huso donde se abra.
 */
const nameOf = (day: string) => new Date(`${day}T12:00:00Z`)
const WEEKDAY_LONG = new Intl.DateTimeFormat('es-CR', { weekday: 'long', timeZone: 'UTC' })
const WEEKDAY_SHORT = new Intl.DateTimeFormat('es-CR', { weekday: 'short', timeZone: 'UTC' })
const DAY_MONTH = new Intl.DateTimeFormat('es-CR', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const MONTH = new Intl.DateTimeFormat('es-CR', { month: 'long', timeZone: 'UTC' })
const DAY_NUMBER = new Intl.DateTimeFormat('es-CR', { day: 'numeric', timeZone: 'UTC' })

export function weekdayShort(day: string): string {
  return WEEKDAY_SHORT.format(nameOf(day))
}

export function dayNumber(day: string): string {
  return DAY_NUMBER.format(nameOf(day))
}

/** `martes 29 de diciembre de 2026`. */
export function formatDayTitle(day: string): string {
  return `${WEEKDAY_LONG.format(nameOf(day))} ${DAY_MONTH.format(nameOf(day))} de ${day.slice(0, 4)}`
}

/** `29 de diciembre`, sin el año, para los avisos que ya están en contexto. */
export function formatDayMonth(day: string): string {
  return DAY_MONTH.format(nameOf(day))
}

/** `28 de diciembre – 3 de enero de 2027`, o con los dos meses si cambian. */
export function formatWeekTitle(first: string, last: string): string {
  if (first.slice(0, 7) === last.slice(0, 7)) {
    return `${dayNumber(first)} – ${dayNumber(last)} de ${MONTH.format(nameOf(first))} de ${last.slice(0, 4)}`
  }

  return `${formatDayMonth(first)} – ${formatDayMonth(last)} de ${last.slice(0, 4)}`
}

function mergeRanges(ranges: Array<MinuteRange>): Array<MinuteRange> {
  const sorted = [...ranges].sort((a, b) => a.start - b.start)
  const merged: Array<MinuteRange> = []

  for (const range of sorted) {
    const last = merged.at(-1)

    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end)
    } else {
      merged.push({ ...range })
    }
  }

  return merged
}

/** Los tramos ISO de una lista, recortados y unidos para un día concreto. */
export function rangesOfDay(
  spans: Array<{ startsAt: string; endsAt: string }>,
  day: string,
): Array<MinuteRange> {
  const dayStart = startOfDay(day).getTime()
  const dayEnd = startOfDay(addDays(day, 1)).getTime()

  return mergeRanges(
    spans.flatMap((span) => {
      const from = Math.max(new Date(span.startsAt).getTime(), dayStart)
      const to = Math.min(new Date(span.endsAt).getTime(), dayEnd)

      if (Number.isNaN(from) || Number.isNaN(to) || to <= from) {
        return []
      }

      return [{ start: (from - dayStart) / 60_000, end: (to - dayStart) / 60_000 }]
    }),
  )
}

/** Lo que queda cerrado dentro de un rango: el complemento de los tramos abiertos. */
export function gapsWithin(bounds: MinuteRange, open: Array<MinuteRange>): Array<MinuteRange> {
  const merged = mergeRanges(open)
  const gaps: Array<MinuteRange> = []
  let cursor = bounds.start

  for (const range of merged) {
    if (range.start > cursor) {
      gaps.push({ start: cursor, end: Math.min(range.start, bounds.end) })
    }

    cursor = Math.max(cursor, range.end)
  }

  if (cursor < bounds.end) {
    gaps.push({ start: cursor, end: bounds.end })
  }

  return gaps.filter((gap) => gap.end > gap.start)
}

function openingMinutes(value: string): number {
  const [hours = '0', minutes = '0'] = value.split(':')

  return Number(hours) * 60 + Number(minutes)
}

/**
 * La altura de la grilla: del primer turno abierto al último, en esas fechas.
 * Si la API todavía no devolvió ventanas (por ejemplo, sin horario cargado) se
 * mira el horario semanal, y si tampoco hay, un día de trabajo razonable. Las
 * citas de fuera de horario igual se dibujan, así que el rango también las
 * cubre.
 */
export function gridBounds({
  days,
  windows,
  ranges,
  appointments,
  slotMinutes,
}: {
  days: Array<string>
  windows: Array<{ startsAt: string; endsAt: string }>
  ranges: Array<OpeningRangeRow>
  appointments: Array<AppointmentRow>
  slotMinutes: number
}): MinuteRange {
  const open = days.flatMap((day) => rangesOfDay(windows, day))
  const weekdays = new Set(days.map((day) => weekdayOf(day)))
  const schedule = open.length > 0 ? [] : ranges.filter((range) => weekdays.has(range.weekday))
  const scheduled = days.flatMap((day) =>
    rangesOfDay(
      appointments.map((item) => ({ startsAt: item.startsAt, endsAt: item.endsAt })),
      day,
    ),
  )
  const seen = [
    ...open,
    ...schedule.map((range) => ({
      start: openingMinutes(range.opens),
      end: openingMinutes(range.closes),
    })),
    ...scheduled,
  ]

  if (seen.length === 0) {
    return { start: 8 * 60, end: 18 * 60 }
  }

  const start = snapDown(Math.min(...seen.map((range) => range.start)), slotMinutes)
  const end = snapUp(Math.max(...seen.map((range) => range.end)), slotMinutes)

  // Un rango de cero alto dejaría la grilla sin filas, así que siempre hay una hora.
  return end - start >= 60 ? { start, end } : { start, end: start + 60 }
}

/** Un bloque ya ubicado en su columna: el carril lo corre a un costado cuando se pisan. */
export type LanePlacement = { lane: number; lanes: number }

/**
 * Reparte en carriles las citas que se pisan, para que dos profesionales a la
 * misma hora se vean las dos y no una encima de la otra. Los grupos se cierran
 * cuando ninguna cita del grupo sigue en curso, que es lo que hace que una cita
 * de la tarde no se corra por culpa de una de la mañana.
 */
export function layoutLanes(
  items: Array<{ id: string; start: number; end: number }>,
): Map<string, LanePlacement> {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end)
  const placement = new Map<string, LanePlacement>()
  let group: Array<{ id: string; lane: number; end: number }> = []
  let laneEnds: Array<number> = []
  let groupEnd = Number.NEGATIVE_INFINITY

  function closeGroup() {
    for (const item of group) {
      placement.set(item.id, { lane: item.lane, lanes: laneEnds.length })
    }

    group = []
    laneEnds = []
    groupEnd = Number.NEGATIVE_INFINITY
  }

  for (const item of sorted) {
    if (item.start >= groupEnd) {
      closeGroup()
    }

    const free = laneEnds.findIndex((end) => end <= item.start)
    const lane = free === -1 ? laneEnds.length : free

    laneEnds[lane] = item.end
    group.push({ id: item.id, lane, end: item.end })
    groupEnd = Math.max(groupEnd, item.end)
  }

  closeGroup()

  return placement
}

/** Una cita ubicada en la columna de un día, lista para dibujar. */
export type DayAppointment = {
  appointment: AppointmentRow
  start: number
  end: number
  lane: number
  lanes: number
}

/**
 * Las citas de un día, recortadas a la grilla y con su carril. Una cita que
 * empezó antes de la primera fila visible se dibuja cortada arriba, no
 * desaparece.
 */
export function appointmentsOfDay(
  appointments: Array<AppointmentRow>,
  day: string,
  bounds: MinuteRange,
): Array<DayAppointment> {
  const dayStart = startOfDay(day).getTime()
  const dayEnd = startOfDay(addDays(day, 1)).getTime()
  const placed = appointments.flatMap((appointment) => {
    const from = Math.max(new Date(appointment.startsAt).getTime(), dayStart)
    const to = Math.min(new Date(appointment.endsAt).getTime(), dayEnd)

    if (Number.isNaN(from) || Number.isNaN(to) || to <= from) {
      return []
    }

    return [
      {
        appointment,
        start: clamp((from - dayStart) / 60_000, bounds.start, bounds.end),
        end: clamp((to - dayStart) / 60_000, bounds.start, bounds.end),
      },
    ]
  })
  const lanes = layoutLanes(placed.map((item) => ({ id: item.appointment.id, ...item })))
  const laidOut: Array<DayAppointment> = []

  for (const item of placed) {
    // Una cita recortada a cero alto no se dibuja: no hay dónde.
    if (item.end <= item.start) {
      continue
    }

    const lane = lanes.get(item.appointment.id)

    laidOut.push({ ...item, lane: lane?.lane ?? 0, lanes: lane?.lanes ?? 1 })
  }

  return laidOut
}

/** Las excepciones de un día, ya ubicadas en minutos y con su motivo. */
export function spansOfDay(
  exceptions: Array<{
    id: string
    kind: CalendarExceptionKind
    startsAt: string
    endsAt: string
    reason: string | null
    userName: string
  }>,
  day: string,
): Array<CalendarSpan> {
  const dayStart = startOfDay(day).getTime()
  const dayEnd = startOfDay(addDays(day, 1)).getTime()

  return exceptions.flatMap((exception) => {
    const from = Math.max(new Date(exception.startsAt).getTime(), dayStart)
    const to = Math.min(new Date(exception.endsAt).getTime(), dayEnd)

    if (Number.isNaN(from) || Number.isNaN(to) || to <= from) {
      return []
    }

    return [
      {
        id: exception.id,
        kind: exception.kind,
        start: (from - dayStart) / 60_000,
        end: (to - dayStart) / 60_000,
        reason: exception.reason,
        ownerName: exception.userName,
      },
    ]
  })
}

/**
 * El próximo turno para agendar sin mirar la grilla: ya con la anticipación
 * mínima del negocio sumada y alineado a la grilla. Si el día se termina, pasa
 * al primero del día siguiente.
 */
export function nextSlot(
  now: Date,
  { slotMinutes, minAdvanceMinutes }: { slotMinutes: number; minAdvanceMinutes: number },
): { day: string; minutes: number } {
  // El minuto en curso ya se está gastando: si corre un segundo de más, el
  // turno se cuenta desde el siguiente, o la anticipación queda corta por uno.
  const partial = now.getSeconds() > 0 || now.getMilliseconds() > 0 ? 1 : 0
  const aligned = snapUp(minutesOfDay(now) + partial + minAdvanceMinutes, slotMinutes)

  return aligned >= MINUTES_IN_DAY
    ? { day: addDays(localDay(now), 1), minutes: 0 }
    : { day: localDay(now), minutes: aligned }
}
