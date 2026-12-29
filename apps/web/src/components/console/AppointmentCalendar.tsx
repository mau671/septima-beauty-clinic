import { useEffect, useRef, useState } from 'react'
import type {
  AgendaWindow,
  AppointmentRow,
  CalendarExceptionRow,
  OpeningRangeRow,
} from '@septima/shared'
import {
  appointmentsOfDay,
  atMinutes,
  clamp,
  dayNumber,
  dayOfInstant,
  formatRange,
  formatTime,
  gapsWithin,
  gridBounds,
  minutesOfDay,
  nowMinutes,
  rangesOfDay,
  snapDown,
  spansOfDay,
  today,
  weekdayShort,
} from '#/lib/agenda.ts'
import type { DayAppointment } from '#/lib/agenda.ts'
import { cn } from '#/lib/utils.ts'

/**
 * La grilla de la agenda: una columna por día en la semana, o una sola cuando
 * se mira el día, con el eje de horas a la izquierda.
 *
 * La capa de arrastre está escrita acá y no en una librería porque es poca:
 * `pointerdown` sobre un hueco abre un tramo, `pointerdown` sobre una cita la
 * mueve con el puntero, y el resto es aritmética de minutos. Todo lo que se
 * arrastra se puede hacer igual con el teclado, desde el botón de agendar o
 * desde el panel de la cita, así que el puntero nunca es la única puerta.
 */

/** El alto de cada turno. La semana entra más apretada que el día. */
const SLOT_HEIGHT = { week: 18, day: 30 }

/** Lo que el padre movió sin esperar a la API, para que el bloque no vuelva atrás. */
export type PendingMove = { id: string; startsAt: string; professionalId: string }

type CreateDrag = { dayIndex: number; anchor: number; start: number; end: number }

type MoveDrag = {
  id: string
  /** Minutos entre el borde de arriba de la cita y el punto donde se agarró. */
  grab: number
  fromStart: number
  fromDayIndex: number
  start: number
  duration: number
  dayIndex: number
  originX: number
  originY: number
  dx: number
  dy: number
  moved: boolean
}

export default function AppointmentCalendar({
  days,
  appointments,
  windows,
  busy,
  exceptions,
  ranges,
  slotMinutes,
  view,
  canCreate,
  canUpdate,
  pendingMove,
  onCreate,
  onMove,
  onOpen,
}: {
  days: Array<string>
  appointments: Array<AppointmentRow>
  windows: Array<AgendaWindow>
  busy: Array<AgendaWindow>
  exceptions: Array<CalendarExceptionRow>
  ranges: Array<OpeningRangeRow>
  slotMinutes: number
  view: 'week' | 'day'
  canCreate: boolean
  canUpdate: boolean
  pendingMove: PendingMove | null
  onCreate: (startsAt: string, minutes: number) => void
  onMove: (appointment: AppointmentRow, startsAt: string) => void
  onOpen: (appointment: AppointmentRow) => void
}) {
  const slot = Math.max(slotMinutes, 5)
  const px = SLOT_HEIGHT[view]
  const bounds = gridBounds({ days, windows, ranges, appointments, slotMinutes: slot })
  const rows = Math.max(Math.round((bounds.end - bounds.start) / slot), 1)
  const height = rows * px
  const todayKey = today()
  const currentMinute = nowMinutes()
  const showsNow = bounds.start <= currentMinute && currentMinute <= bounds.end
  const columns = useRef<Array<HTMLDivElement | null>>([])
  // Un arrastre no tiene que terminar abriendo la cita: el clic que sigue se come.
  const swallowed = useRef(false)
  const scroller = useRef<HTMLDivElement | null>(null)
  const scrolledFor = useRef('')
  const [creating, setCreating] = useState<CreateDrag | null>(null)
  const [move, setMove] = useState<MoveDrag | null>(null)
  const daysKey = days.join()
  const placed = applyPendingMove(appointments, pendingMove)
  /*
   * Los tramos bloqueados salen de las excepciones, que es donde está el
   * motivo, y de lo ocupado que no es una cita, por si la excepción no llegó.
   * Se juntan por horario: un bloqueo sin dueña la API lo repite por cada
   * profesional y en la grilla es un solo tramo.
   */
  const blockSpans = new Map<string, CalendarExceptionRow>()

  for (const exception of exceptions.filter((item) => item.kind === 'block')) {
    blockSpans.set(blockKey(exception), exception)
  }

  for (const span of busy) {
    const taken = appointments.some(
      (item) =>
        item.professionalId === span.professionalId &&
        new Date(item.startsAt).getTime() === new Date(span.startsAt).getTime(),
    )
    const key = blockKey(span)

    if (!taken && !blockSpans.has(key)) {
      blockSpans.set(key, {
        id: key,
        userId: span.professionalId,
        kind: 'block',
        startsAt: span.startsAt,
        endsAt: span.endsAt,
        reason: null,
        userName: '',
      })
    }
  }

  const blocked = [...blockSpans.values()]
  const hourMarks = hourMarksOf(bounds)
  const todayIsVisible = days.includes(todayKey)
  const firstOfToday = todayIsVisible
    ? appointments.reduce<number | null>((earliest, item) => {
        if (dayOfInstant(item.startsAt) !== todayKey) {
          return earliest
        }

        const minutes = minutesOfDay(item.startsAt)

        return earliest === null ? minutes : Math.min(earliest, minutes)
      }, null)
    : null
  const anchorMinutes = todayIsVisible && showsNow ? currentMinute : (firstOfToday ?? bounds.start)

  /*
   * La grilla abre donde está la atención: la hora actual si se mira hoy, o la
   * primera cita del día. Sin esto, una agenda de la tarde abre a las 8 y hay
   * que bajar a mano. Solo se corre al cambiar de periodo, no con cada dato.
   */
  useEffect(() => {
    const element = scroller.current
    const period = `${daysKey}/${view}`

    if (!element || scrolledFor.current === period) {
      return
    }

    scrolledFor.current = period

    // Si la grilla entra entera, correrla solo recorta la primera fila.
    if (element.scrollHeight <= element.clientHeight + 1) {
      return
    }

    element.scrollTop = Math.max(((anchorMinutes - bounds.start) / slot) * px - px * 3, 0)
  }, [daysKey, view, anchorMinutes, bounds.start, slot, px])

  function pointerMinutes(event: React.PointerEvent<HTMLElement>, index: number): number {
    const rect = columns.current[index]?.getBoundingClientRect()

    if (!rect) {
      return bounds.start
    }

    return bounds.start + ((event.clientY - rect.top) / px) * slot
  }

  /** La columna que hay debajo del puntero, o la más cercana si se salió de la grilla. */
  function columnAt(clientX: number): number {
    let nearest = 0
    let distance = Number.POSITIVE_INFINITY

    for (const [index, column] of columns.current.entries()) {
      const rect = column?.getBoundingClientRect()

      if (!rect) {
        continue
      }

      if (clientX >= rect.left && clientX <= rect.right) {
        return index
      }

      const gap = Math.min(Math.abs(clientX - rect.left), Math.abs(clientX - rect.right))

      if (gap < distance) {
        nearest = index
        distance = gap
      }
    }

    return nearest
  }

  function beginCreate(event: React.PointerEvent<HTMLDivElement>, index: number) {
    if (!canCreate || event.button !== 0) {
      return
    }

    const head = clamp(
      snapDown(pointerMinutes(event, index), slot),
      bounds.start,
      bounds.end - slot,
    )

    event.currentTarget.setPointerCapture(event.pointerId)
    setCreating({ dayIndex: index, anchor: head, start: head, end: head + slot })
  }

  function extendCreate(event: React.PointerEvent<HTMLDivElement>) {
    if (!creating) {
      return
    }

    const head = clamp(
      snapDown(pointerMinutes(event, creating.dayIndex), slot),
      bounds.start,
      bounds.end - slot,
    )

    setCreating({
      ...creating,
      start: Math.min(head, creating.anchor),
      end: Math.max(head + slot, creating.anchor + slot),
    })
  }

  function endCreate() {
    if (!creating) {
      return
    }

    const day = days[creating.dayIndex]

    setCreating(null)

    if (day) {
      onCreate(atMinutes(day, creating.start).toISOString(), creating.end - creating.start)
    }
  }

  function beginMove(
    event: React.PointerEvent<HTMLButtonElement>,
    index: number,
    item: DayAppointment,
  ) {
    if (!canUpdate || event.button !== 0) {
      return
    }

    event.stopPropagation()
    swallowed.current = false
    event.currentTarget.setPointerCapture(event.pointerId)
    setMove({
      id: item.appointment.id,
      grab: clamp(
        pointerMinutes(event, index) - item.start,
        0,
        Math.max(item.end - item.start - 1, 0),
      ),
      fromStart: item.start,
      fromDayIndex: index,
      start: item.start,
      duration: item.end - item.start,
      dayIndex: index,
      originX: event.clientX,
      originY: event.clientY,
      dx: 0,
      dy: 0,
      moved: false,
    })
  }

  function dragMove(event: React.PointerEvent<HTMLButtonElement>) {
    if (!move) {
      return
    }

    const dx = event.clientX - move.originX
    const dy = event.clientY - move.originY
    const index = columnAt(event.clientX)
    const start = clamp(
      snapDown(pointerMinutes(event, index) - move.grab, slot),
      bounds.start,
      Math.max(bounds.end - move.duration, bounds.start),
    )

    setMove({
      ...move,
      dx,
      dy,
      dayIndex: index,
      start,
      moved: move.moved || Math.abs(dx) > 4 || Math.abs(dy) > 4,
    })
  }

  function endMove() {
    if (!move) {
      return
    }

    const appointment = placed.find((item) => item.id === move.id)
    const day = days[move.dayIndex]

    setMove(null)

    if (!appointment) {
      return
    }

    // Un clic sin desplazamiento abre la cita, y de eso se encarga el `click`.
    if (!move.moved) {
      return
    }

    swallowed.current = true

    if (!day || (move.dayIndex === move.fromDayIndex && move.start === move.fromStart)) {
      return
    }

    onMove(appointment, atMinutes(day, move.start).toISOString())
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      {/* En el teléfono la semana no entra: se corre de costado en vez de apretarse. */}
      <div className="overflow-x-auto">
        <div className={cn('flex flex-col', view === 'week' && 'min-w-[48rem]')}>
          <div className="flex border-b border-border bg-muted/40">
            <div className="w-14 shrink-0 border-e border-border" />
            <div className="flex flex-1">
              {days.map((day) => (
                <div
                  className={cn(
                    'flex min-w-0 flex-1 flex-col items-center gap-0.5 border-s border-border py-2 first:border-s-0',
                    day === todayKey && 'bg-background',
                  )}
                  key={day}
                >
                  <span className="text-muted-foreground text-xs">{weekdayShort(day)}</span>
                  <span
                    className={cn(
                      'text-sm tabular-nums',
                      day === todayKey && 'font-medium text-foreground',
                    )}
                  >
                    {dayNumber(day)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex max-h-[calc(100dvh-16rem)] min-h-72 overflow-y-auto" ref={scroller}>
            <div className="relative w-14 shrink-0 border-e border-border" style={{ height }}>
              {hourMarks.map((mark) => (
                <span
                  className={cn(
                    'absolute end-2 text-muted-foreground text-xs tabular-nums',
                    // La primera hora no se corre hacia arriba: quedaría cortada.
                    mark === bounds.start ? 'translate-y-0' : '-translate-y-1/2',
                  )}
                  key={mark}
                  style={{
                    top: ((mark - bounds.start) / slot) * px + (mark === bounds.start ? 6 : 0),
                  }}
                >
                  {formatTime(mark)}
                </span>
              ))}
            </div>

            <div className="relative flex flex-1" style={{ height }}>
              {days.map((day, index) => {
                const open = rangesOfDay(windows, day)
                const items = appointmentsOfDay(placed, day, bounds)
                const spans = spansOfDay(blocked, day)
                const draft = creating?.dayIndex === index ? creating : null
                const target = move?.dayIndex === index && move.moved ? move : null

                return (
                  <div
                    className="relative min-w-0 flex-1 border-s border-border first:border-s-0"
                    key={day}
                    ref={(element) => {
                      columns.current[index] = element
                    }}
                  >
                    {/* Capa de fondo: acá se arrastra para abrir un hueco nuevo. */}
                    <div
                      className={cn('absolute inset-0', canCreate && 'cursor-copy')}
                      onPointerCancel={() => setCreating(null)}
                      onPointerDown={(event) => beginCreate(event, index)}
                      onPointerMove={extendCreate}
                      onPointerUp={endCreate}
                      style={{ touchAction: 'pan-y' }}
                    />

                    {open.length === 0 ? (
                      <div className="pointer-events-none absolute inset-0 bg-muted/60" />
                    ) : (
                      gapsWithin(bounds, open).map((gap) => (
                        <div
                          className="pointer-events-none absolute inset-x-0 bg-muted/50"
                          key={`${gap.start}-${gap.end}`}
                          style={{
                            top: ((gap.start - bounds.start) / slot) * px,
                            height: ((gap.end - gap.start) / slot) * px,
                          }}
                        />
                      ))
                    )}

                    {hourMarks.map((mark) => (
                      <div
                        className="pointer-events-none absolute inset-x-0 border-t border-border/60"
                        key={mark}
                        style={{
                          top:
                            ((mark - bounds.start) / slot) * px + (mark === bounds.start ? 4 : 0),
                        }}
                      />
                    ))}

                    {open.length === 0 ? (
                      <p className="pointer-events-none absolute inset-x-0 top-3 text-center text-muted-foreground text-xs">
                        Cerrado
                      </p>
                    ) : null}

                    {spans.map((span) => (
                      <div
                        className="pointer-events-none absolute inset-x-0.5 z-10 flex flex-col overflow-hidden rounded-md border border-border border-dashed bg-muted px-1.5 py-1 text-muted-foreground"
                        key={span.id}
                        style={{
                          top: ((span.start - bounds.start) / slot) * px,
                          height: Math.max(((span.end - span.start) / slot) * px - 1, 16),
                        }}
                        title={span.ownerName ? `Bloqueado por ${span.ownerName}` : 'Bloqueado'}
                      >
                        <span className="truncate font-medium text-[11px] leading-tight">
                          Bloqueado
                        </span>
                        {span.reason ? (
                          <span className="truncate text-[11px] leading-tight">{span.reason}</span>
                        ) : null}
                      </div>
                    ))}

                    {items.map((item) => (
                      <AppointmentBlock
                        canUpdate={canUpdate}
                        dragging={move?.id === item.appointment.id ? move : null}
                        heightPx={((item.end - item.start) / slot) * px}
                        item={item}
                        key={item.appointment.id}
                        onOpen={() => {
                          // El clic que cierra un arrastre no abre la cita.
                          if (swallowed.current) {
                            swallowed.current = false
                            return
                          }

                          onOpen(item.appointment)
                        }}
                        onPointerCancel={() => setMove(null)}
                        onPointerDown={(event) => beginMove(event, index, item)}
                        onPointerMove={dragMove}
                        onPointerUp={endMove}
                        topPx={((item.start - bounds.start) / slot) * px}
                        wide={view === 'day'}
                      />
                    ))}

                    {draft ? (
                      <div
                        className="pointer-events-none absolute inset-x-1 z-20 rounded-md border border-brand-gold bg-brand-gold-light/70 px-1 py-0.5"
                        style={{
                          top: ((draft.start - bounds.start) / slot) * px,
                          height: ((draft.end - draft.start) / slot) * px - 1,
                        }}
                      >
                        <span className="text-[11px] text-brand-ink tabular-nums">
                          {formatRange(draft.start, draft.end)}
                        </span>
                      </div>
                    ) : null}

                    {target ? (
                      <div
                        className="pointer-events-none absolute inset-x-1 z-10 rounded-md border border-brand-gold border-dashed"
                        style={{
                          top: ((target.start - bounds.start) / slot) * px,
                          height: (target.duration / slot) * px - 1,
                        }}
                      />
                    ) : null}

                    {showsNow && day === todayKey ? (
                      <div
                        className="pointer-events-none absolute inset-x-0 z-30 flex items-center"
                        style={{ top: ((currentMinute - bounds.start) / slot) * px }}
                      >
                        <span className="-ms-1 size-2 rounded-full bg-destructive" />
                        <span className="h-px flex-1 bg-destructive" />
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Un bloque de cita. Muestra el nombre, el servicio y la hora, y crece con el
 * hueco: en un turno de un cuarto de hora no entra más que el nombre.
 */
function AppointmentBlock({
  item,
  topPx,
  heightPx,
  wide,
  canUpdate,
  dragging,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onOpen,
}: {
  item: DayAppointment
  topPx: number
  heightPx: number
  wide: boolean
  canUpdate: boolean
  dragging: MoveDrag | null
  onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => void
  onPointerMove: (event: React.PointerEvent<HTMLButtonElement>) => void
  onPointerUp: () => void
  onPointerCancel: () => void
  onOpen: () => void
}) {
  const { appointment, start, end, lane, lanes } = item

  return (
    <button
      aria-label={`${appointment.clientName}, ${appointment.serviceName}, ${formatRange(start, end)}, ${appointment.professionalName}`}
      className={cn(
        'absolute z-20 flex flex-col overflow-hidden rounded-md border px-1.5 py-1 text-start',
        appointment.status === 'confirmed' &&
          'border-brand-gold/50 bg-brand-gold-light/70 text-brand-ink',
        appointment.status === 'scheduled' &&
          'border-brand-beige-dark bg-brand-beige/45 text-brand-ink',
        appointment.status === 'done' && 'border-brand-mint bg-brand-mint/80 text-brand-ink',
        appointment.status === 'no_show' &&
          'border-border bg-muted text-muted-foreground line-through',
        canUpdate && 'cursor-grab',
        dragging && 'z-40 cursor-grabbing shadow-lg',
      )}
      data-status={appointment.status}
      onClick={onOpen}
      onPointerCancel={onPointerCancel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{
        top: topPx,
        left: `calc(${(lane / lanes) * 100}% + 1px)`,
        width: `calc(${100 / lanes}% - 3px)`,
        height: Math.max(heightPx - 1, 14),
        transform: dragging ? `translate3d(${dragging.dx}px, ${dragging.dy}px, 0)` : undefined,
        touchAction: 'none',
      }}
      title={`${appointment.clientName} · ${appointment.serviceName} · ${formatRange(start, end)} · ${appointment.professionalName}`}
      type="button"
    >
      <span className="truncate font-medium text-[11px] leading-tight">
        {appointment.clientName}
      </span>
      {heightPx >= 34 ? (
        <span className="truncate text-[11px] leading-tight opacity-80">
          {appointment.serviceName}
        </span>
      ) : null}
      {heightPx >= 52 || wide ? (
        <span className="truncate text-[11px] leading-tight tabular-nums opacity-80">
          {formatRange(start, end)}
        </span>
      ) : null}
      {wide ? (
        <span className="truncate text-[11px] leading-tight opacity-80">
          {appointment.professionalName}
        </span>
      ) : null}
    </button>
  )
}

/** El horario de un tramo, que es lo que identifica un bloqueo en la grilla. */
function blockKey(span: { startsAt: string; endsAt: string }): string {
  return `${span.startsAt}|${span.endsAt}`
}

/** Las horas en punto que caen dentro de la grilla, para el eje y las líneas. */
function hourMarksOf({ start, end }: { start: number; end: number }): Array<number> {
  const marks: Array<number> = []

  for (let mark = Math.ceil(start / 60) * 60; mark <= end; mark += 60) {
    marks.push(mark)
  }

  return marks
}

/** El movimiento optimista del padre, para que el bloque no vuelva mientras viaja. */
function applyPendingMove(
  appointments: Array<AppointmentRow>,
  pending: PendingMove | null,
): Array<AppointmentRow> {
  if (!pending) {
    return appointments
  }

  return appointments.map((appointment) => {
    if (appointment.id !== pending.id) {
      return appointment
    }

    const duration =
      new Date(appointment.endsAt).getTime() - new Date(appointment.startsAt).getTime()

    return {
      ...appointment,
      startsAt: pending.startsAt,
      endsAt: new Date(new Date(pending.startsAt).getTime() + duration).toISOString(),
      professionalId: pending.professionalId,
    }
  })
}
