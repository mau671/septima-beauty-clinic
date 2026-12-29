import { z } from 'zod'

/**
 * La agenda: horarios de atención, excepciones, citas y cobros.
 *
 * Las horas del día van como `HH:MM` y las fechas como instantes ISO, igual que
 * el resto del contrato. El día de la semana es 0 para domingo y 6 para
 * sábado, que es lo que devuelve `Date.getDay()`.
 */

export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const
export type Weekday = (typeof WEEKDAYS)[number]

/** El estado de una cita. `done` es la que se atendió y `no_show` la que no vino. */
export const APPOINTMENT_STATUS = [
  'scheduled',
  'confirmed',
  'done',
  'cancelled',
  'no_show',
] as const
export type AppointmentStatus = (typeof APPOINTMENT_STATUS)[number]

/** Los estados que siguen ocupando la agenda. */
export const ACTIVE_APPOINTMENT_STATUS = ['scheduled', 'confirmed', 'done'] as const

/** Cómo pagó la clienta. El efectivo y los medios electrónicos del país. */
export const PAYMENT_METHODS = ['cash', 'sinpe', 'transfer', 'card', 'other'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

/**
 * Lo que se sale del horario semanal. `closed` cierra un día, `block` ocupa un
 * tramo con un motivo y `open` agrega una apertura que el horario no tiene.
 */
export const CALENDAR_EXCEPTION_KINDS = ['closed', 'block', 'open'] as const
export type CalendarExceptionKind = (typeof CALENDAR_EXCEPTION_KINDS)[number]

const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'time must be HH:MM')

const instant = z.iso.datetime({ offset: true })

const identifier = z.string().min(1).max(128)

/** Un tramo del horario semanal de una profesional, o del negocio si no hay dueña. */
export const openingRangeSchema = z
  .object({
    userId: identifier.nullish(),
    weekday: z.number().int().min(0).max(6),
    opens: timeOfDay,
    closes: timeOfDay,
  })
  .refine((range) => range.opens < range.closes, {
    message: 'an opening range has to end after it starts',
  })

export type OpeningRange = z.infer<typeof openingRangeSchema>

export const openingRangesSchema = z
  .array(openingRangeSchema)
  .max(70)
  // Dos tramos que abren a la misma hora chocan con la llave de la tabla, así
  // que se rechazan acá y el panel recibe un 400 en vez de un error de la base.
  .refine(
    (ranges) =>
      new Set(ranges.map((range) => `${range.userId ?? ''}|${range.weekday}|${range.opens}`))
        .size === ranges.length,
    { message: 'a weekday cannot open twice at the same time' },
  )

/** Cómo late la agenda. Son datos del negocio, no constantes del código. */
export const DEFAULT_SLOT_MINUTES = 15
export const DEFAULT_MIN_LEAD_MINUTES = 30

export const scheduleSettingsSchema = z.object({
  /** Cada cuánto puede empezar un turno: 15 deja turnos a las 9:00 y 9:15. */
  slotMinutes: z.number().int().min(5).max(120),
  /** Con cuánta anticipación se puede reservar. Cero deja reservar para ya. */
  minLeadMinutes: z.number().int().min(0).max(10_080),
})

export type ScheduleSettings = z.infer<typeof scheduleSettingsSchema>

/**
 * El horario se guarda por ámbito y completo: el del negocio, con `userId`
 * nulo, o el de una profesional. Reemplazar es idempotente, así que el panel
 * manda la semana entera y no persigue filas.
 */
export const scheduleUpdateSchema = z.object({
  userId: identifier.nullish(),
  ranges: openingRangesSchema,
  /** Solo se toca cuando el panel manda cómo late la agenda. */
  settings: scheduleSettingsSchema.partial().nullish(),
})

export type ScheduleUpdate = z.infer<typeof scheduleUpdateSchema>

/** Un día cerrado, un tramo bloqueado o una apertura extraordinaria. */
export const calendarExceptionSchema = z
  .object({
    userId: identifier.nullish(),
    kind: z.enum(CALENDAR_EXCEPTION_KINDS),
    startsAt: instant,
    endsAt: instant,
    reason: z.string().trim().max(200).nullish(),
  })
  .refine((exception) => exception.startsAt < exception.endsAt, {
    message: 'an exception has to end after it starts',
  })

export type CalendarException = z.infer<typeof calendarExceptionSchema>

export const appointmentCreateSchema = z.object({
  clientId: identifier,
  serviceId: identifier,
  professionalId: identifier,
  startsAt: instant,
  notes: z.string().trim().max(1000).nullish(),
  /** Agendar fuera del horario o de la anticipación mínima, solo con el permiso. */
  override: z.boolean().default(false),
})

export type AppointmentCreate = z.infer<typeof appointmentCreateSchema>

/**
 * Reprogramar es mover la cita, así que cambia el inicio y, si hace falta, la
 * profesional. El servicio no se cambia: se cancela y se agenda otra.
 */
export const appointmentUpdateSchema = z
  .object({
    status: z.enum(APPOINTMENT_STATUS),
    professionalId: identifier,
    startsAt: instant,
    notes: z.string().trim().max(1000).nullish(),
    override: z.boolean(),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, {
    message: 'nothing to change',
  })

export type AppointmentUpdate = z.infer<typeof appointmentUpdateSchema>

/**
 * Un cobro con sus líneas. Una línea es una cita o un concepto suelto con su
 * monto, así un mismo pago puede cubrir dos citas o una cita y algo de
 * mostrador. Los montos van en céntimos, como los precios del catálogo.
 */
export const paymentLineSchema = z.object({
  appointmentId: identifier.nullish(),
  concept: z.string().trim().max(120).nullish(),
  amountCents: z.number().int().positive().max(100_000_000_000),
})

export type PaymentLine = z.infer<typeof paymentLineSchema>

/** El monto puede cobrarse en partes, así que cada pago es una línea o varias. */
export const paymentCreateSchema = z
  .object({
    method: z.enum(PAYMENT_METHODS),
    reference: z.string().trim().max(120).nullish(),
    paidAt: instant,
    notes: z.string().trim().max(1000).nullish(),
    lines: z.array(paymentLineSchema).min(1).max(20),
  })
  .refine((payment) => payment.lines.every((line) => line.appointmentId || line.concept), {
    message: 'each line needs an appointment or a concept',
  })

export type PaymentCreate = z.infer<typeof paymentCreateSchema>

/** Un cobro no se borra: se anula, con su motivo. */
export const paymentVoidSchema = z.object({
  reason: z.string().trim().min(1).max(200),
})

export type PaymentVoid = z.infer<typeof paymentVoidSchema>

/*
 * Lo que la API devuelve. Las filas salen tal cual de la base, con las fechas
 * ya serializadas como instantes ISO, así el panel y la API hablan del mismo
 * contrato y el panel no arma sus propios tipos.
 */

export const openingRangeRowSchema = z.object({
  id: z.string(),
  userId: z.string().nullable(),
  weekday: z.number().int(),
  opens: z.string(),
  closes: z.string(),
})

export type OpeningRangeRow = z.infer<typeof openingRangeRowSchema>

export const calendarExceptionRowSchema = z.object({
  id: z.string(),
  userId: z.string().nullable(),
  kind: z.enum(CALENDAR_EXCEPTION_KINDS),
  startsAt: z.string(),
  endsAt: z.string(),
  reason: z.string().nullable(),
  userName: z.string(),
})

export type CalendarExceptionRow = z.infer<typeof calendarExceptionRowSchema>

export const scheduleResponseSchema = z.object({
  data: z.object({
    ranges: z.array(openingRangeRowSchema),
    settings: scheduleSettingsSchema,
  }),
})

export type Schedule = z.infer<typeof scheduleResponseSchema>['data']

export const scheduleExceptionsSchema = z.object({ data: z.array(calendarExceptionRowSchema) })

export const calendarExceptionResponseSchema = z.object({ data: calendarExceptionRowSchema })

/**
 * Una cita con lo que hace falta para dibujarla y cobrarla sin cruzar tablas:
 * el nombre de la clienta y el de la profesional viajan con la fila, y el
 * servicio va con la copia de lo que valía cuando se agendó.
 */
export const appointmentRowSchema = z.object({
  id: z.string(),
  clientId: z.string(),
  serviceId: z.string(),
  professionalId: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  status: z.enum(APPOINTMENT_STATUS),
  notes: z.string().nullable(),
  serviceName: z.string(),
  durationMinutes: z.number().int(),
  priceCents: z.number().int(),
  userName: z.string(),
  clientName: z.string(),
  professionalName: z.string(),
})

export type AppointmentRow = z.infer<typeof appointmentRowSchema>

export const appointmentListSchema = z.object({ data: z.array(appointmentRowSchema) })

export const appointmentResponseSchema = z.object({ data: appointmentRowSchema })

/** Un tramo del día, con la profesional a la que pertenece. */
export const agendaWindowSchema = z.object({
  professionalId: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
})

export type AgendaWindow = z.infer<typeof agendaWindowSchema>

/**
 * Lo que se puede ofrecer en un rango: las ventanas abiertas ya recortadas por
 * las excepciones y los tramos ocupados por citas o bloqueos.
 */
export const availabilityResponseSchema = z.object({
  data: z.object({
    windows: z.array(agendaWindowSchema),
    busy: z.array(agendaWindowSchema),
  }),
})

export type Availability = z.infer<typeof availabilityResponseSchema>['data']

export const paymentLineRowSchema = z.object({
  id: z.string(),
  appointmentId: z.string().nullable(),
  concept: z.string().nullable(),
  amountCents: z.number().int(),
})

export type PaymentLineRow = z.infer<typeof paymentLineRowSchema>

export const paymentRowSchema = z.object({
  id: z.string(),
  method: z.enum(PAYMENT_METHODS),
  reference: z.string().nullable(),
  paidAt: z.string(),
  notes: z.string().nullable(),
  takenById: z.string().nullable(),
  takenByName: z.string(),
  voidedAt: z.string().nullable(),
  voidedReason: z.string().nullable(),
  /** Sale de sumar las líneas: un cobro no guarda su total. */
  totalCents: z.number().int(),
  lines: z.array(paymentLineRowSchema),
})

export type PaymentRow = z.infer<typeof paymentRowSchema>

export const paymentListSchema = z.object({ data: z.array(paymentRowSchema) })

export const paymentResponseSchema = z.object({ data: paymentRowSchema })
