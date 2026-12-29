import { dayInCostaRica, PAYMENT_METHODS } from '@septima/shared'
import type { AppointmentRow, PaymentLineRow, PaymentMethod, PaymentRow } from '@septima/shared'
import { shortDate } from './console-copy.ts'

/**
 * Las palabras y las cuentas de los cobros. La pantalla piensa en días de Costa
 * Rica y la API en instantes ISO, así que la conversión vive acá una sola vez,
 * igual que la suma del periodo y lo que cada cita ya tiene cobrado.
 */

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  sinpe: 'SINPE',
  transfer: 'Transferencia',
  card: 'Tarjeta',
  other: 'Otro',
}

export const PAYMENT_METHOD_ITEMS = PAYMENT_METHODS.map((value) => ({
  value,
  label: PAYMENT_METHOD_LABELS[value],
}))

/**
 * Cuántos días se miran hacia atrás para nombrar las citas de un cobro y para
 * ofrecer las que se pueden cobrar. Una cita se cobra el día que se atiende, la
 * seña antes y el saldo unos días después, así que la ventana se abre hacia los
 * dos lados y no solo sobre el día del cobro.
 */
const LOOKBACK_DAYS = 90
const LOOKAHEAD_DAYS = 60

/** Corre un día del panel, sin que el huso horario lo mueva. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

/** El arranque de un día del panel como instante, en el huso del negocio. */
export function startOfDay(day: string): string {
  return `${day}T00:00:00-06:00`
}

/** El final de un día del panel como instante, en el huso del negocio. */
export function endOfDay(day: string): string {
  return `${day}T23:59:59-06:00`
}

/** El día de Costa Rica de un instante, `2026-12-29`. */
export function dayOf(instant: string): string {
  return dayInCostaRica(new Date(instant))
}

const timeFormatter = new Intl.DateTimeFormat('es-CR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Costa_Rica',
})

/** La hora de una cita en el huso del negocio, `10:00`. */
export function timeOfDay(instant: string): string {
  return timeFormatter.format(new Date(instant))
}

/** Una cita en una sola línea: el día, la hora, la clienta y el servicio. */
export function appointmentLabel({ startsAt, clientName, serviceName }: AppointmentRow): string {
  return `${shortDate(startsAt)} ${timeOfDay(startsAt)} · ${clientName} · ${serviceName}`
}

/**
 * Lo que dice una línea del cobro: el concepto suelto, o la cita con su clienta.
 * Una cita que quedó fuera de la ventana cargada se nombra igual, porque el
 * cobro siempre tiene que decir qué se cobró.
 */
export function lineLabel(
  line: PaymentLineRow,
  appointments: ReadonlyMap<string, AppointmentRow>,
): string {
  if (line.concept) {
    return line.concept
  }

  const appointment = line.appointmentId ? appointments.get(line.appointmentId) : undefined

  return appointment ? `${appointment.clientName} · ${appointment.serviceName}` : 'Cita sin detalle'
}

export type PaymentTotals = {
  totalCents: number
  activeCents: number
  voidedCents: number
  count: number
}

/** El periodo sumado, con lo anulado aparte: se ve en el total, no se esconde. */
export function paymentTotals(payments: ReadonlyArray<PaymentRow>): PaymentTotals {
  let activeCents = 0
  let voidedCents = 0

  for (const payment of payments) {
    if (payment.voidedAt) {
      voidedCents += payment.totalCents
    } else {
      activeCents += payment.totalCents
    }
  }

  return {
    totalCents: activeCents + voidedCents,
    activeCents,
    voidedCents,
    count: payments.length,
  }
}

/** Lo que cada cita ya tiene cobrado, sin contar los cobros anulados. */
export function paidByAppointment(payments: ReadonlyArray<PaymentRow>): Map<string, number> {
  const paid = new Map<string, number>()

  for (const payment of payments) {
    if (payment.voidedAt) {
      continue
    }

    for (const line of payment.lines) {
      if (line.appointmentId) {
        paid.set(line.appointmentId, (paid.get(line.appointmentId) ?? 0) + line.amountCents)
      }
    }
  }

  return paid
}

/**
 * El rango que se le pide a la API para el listado y el que hace falta para
 * nombrar las citas que aparecen en sus líneas.
 */
export function periodRanges({ from, to }: { from: string; to: string }) {
  return {
    payments: { from: startOfDay(from), to: endOfDay(to) },
    appointments: {
      from: startOfDay(addDays(from, -LOOKBACK_DAYS)),
      to: endOfDay(to),
    },
  }
}

/** La ventana de citas y cobros del panel de registro, alrededor de un día. */
export function registrationWindow(day: string) {
  return {
    from: startOfDay(addDays(day, -LOOKBACK_DAYS)),
    to: endOfDay(addDays(day, LOOKAHEAD_DAYS)),
  }
}
