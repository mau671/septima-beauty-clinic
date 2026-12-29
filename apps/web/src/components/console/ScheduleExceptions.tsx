import { useState } from 'react'
import type { FormEvent } from 'react'
import { CALENDAR_EXCEPTION_KINDS, dayInCostaRica, todayInCostaRica } from '@septima/shared'
import type { CalendarExceptionKind, CalendarExceptionRow } from '@septima/shared'
import { CircleAlertIcon, Trash2Icon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { FramePanel, FrameTitle } from '#/components/ui/frame.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { createScheduleException, deleteScheduleException } from '#/lib/console.ts'

/**
 * Lo que se sale del horario semanal: los días cerrados, los tramos bloqueados
 * con su motivo y las aperturas extraordinarias. Cada excepción se guarda sola,
 * así que la lista se actualiza con lo que devuelve la API y no hace falta
 * esperar al botón del horario.
 */

const KIND_LABELS: Record<CalendarExceptionKind, string> = {
  closed: 'Día cerrado',
  block: 'Tramo bloqueado',
  open: 'Apertura extraordinaria',
}

const KIND_ITEMS = CALENDAR_EXCEPTION_KINDS.map((kind) => ({
  value: kind,
  label: KIND_LABELS[kind],
}))

/**
 * Costa Rica está siempre seis horas detrás de UTC, así que el desfase se
 * escribe explícito: las horas del formulario son del día local del negocio.
 */
const LOCAL_OFFSET = '-06:00'

const DAY_MS = 86_400_000

/** El instante de un día local a una hora del día. */
function instantOf(day: string, time: string): string {
  return new Date(`${day}T${time}:00${LOCAL_OFFSET}`).toISOString()
}

/** Corre días de calendario sobre una fecha `YYYY-MM-DD`. */
function shiftDay(day: string, days: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

const dayFormatter = new Intl.DateTimeFormat('es-CR', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
  weekday: 'long',
})

const timeFormatter = new Intl.DateTimeFormat('es-CR', {
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  timeZone: 'America/Costa_Rica',
})

/** `Lunes 5 de enero`, que es como se lee una fecha en el panel. */
function dayLabel(day: string): string {
  const text = dayFormatter.format(new Date(`${day}T12:00:00Z`))

  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** La hora local de un instante, en `HH:MM`. */
function timeLabel(instant: string): string {
  return timeFormatter.format(new Date(instant))
}

/** Cuándo cae la excepción, en el día local del negocio. */
function whenLabel(exception: CalendarExceptionRow): string {
  const day = dayLabel(dayInCostaRica(new Date(exception.startsAt)))

  return exception.kind === 'closed'
    ? day
    : `${day}, de ${timeLabel(exception.startsAt)} a ${timeLabel(exception.endsAt)}`
}

/** El nombre del botón que quita una fila, con la fecha en minúscula porque va dentro de una frase. */
function removeLabel(exception: CalendarExceptionRow): string {
  const when = whenLabel(exception)
  const kind = KIND_LABELS[exception.kind].toLowerCase()

  return `Quitar ${kind} del ${when.charAt(0).toLowerCase()}${when.slice(1)}`
}

export default function ScheduleExceptions({
  userId,
  scopeName,
  exceptions,
  error,
  canUpdate,
}: {
  /** Sin dueña son las del negocio, que valen para todas las profesionales. */
  userId: string | null
  scopeName: string
  exceptions: Array<CalendarExceptionRow>
  error: string | null
  canUpdate: boolean
}) {
  const [rows, setRows] = useState(exceptions)
  const [kind, setKind] = useState<CalendarExceptionKind>('closed')
  const [day, setDay] = useState(() => shiftDay(todayInCostaRica(), 1))
  const [opens, setOpens] = useState('09:00')
  const [closes, setCloses] = useState('10:00')
  const [reason, setReason] = useState('')
  const [issue, setIssue] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)

  const visible = rows
    .filter((row) => (row.userId ?? null) === userId)
    .sort((left, right) => left.startsAt.localeCompare(right.startsAt))
  const scope = userId ? `de ${scopeName}` : 'del negocio'

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!day) {
      setIssue('Elige el día de la excepción para poder guardarla.')
      return
    }

    const startsAt = instantOf(day, kind === 'closed' ? '00:00' : opens)
    const endsAt = instantOf(
      kind === 'closed' ? shiftDay(day, 1) : day,
      kind === 'closed' ? '00:00' : closes,
    )

    if (startsAt >= endsAt) {
      setIssue('La hora de fin tiene que ser posterior a la de inicio, elige otro tramo.')
      return
    }

    setPending(true)
    setIssue(null)

    try {
      const created = await createScheduleException({
        data: { userId, kind, startsAt, endsAt, reason: reason.trim() || null },
      })

      if (!created.ok) {
        setIssue(errorCopy(created.error))
        return
      }

      setRows((current) => [...current, created.data])
      setReason('')
      toastManager.add({ title: 'Excepción agregada', type: 'success' })
    } catch {
      setIssue(errorCopy('offline'))
    } finally {
      setPending(false)
    }
  }

  async function handleRemove(exception: CalendarExceptionRow) {
    setRemoving(exception.id)

    try {
      const removed = await deleteScheduleException({ data: { id: exception.id } })

      if (!removed.ok) {
        toastManager.add({ title: errorCopy(removed.error), type: 'error' })
        return
      }

      setRows((current) => current.filter((row) => row.id !== exception.id))
      toastManager.add({ title: 'Excepción eliminada', type: 'success' })
    } catch {
      toastManager.add({ title: errorCopy('offline'), type: 'error' })
    } finally {
      setRemoving(null)
    }
  }

  return (
    <FramePanel className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <FrameTitle>Excepciones</FrameTitle>
        <p className="text-muted-foreground text-sm">
          Las excepciones de los próximos 60 días {scope}.
        </p>
      </div>

      {error ? (
        <Alert variant="error">
          <CircleAlertIcon className="size-4" />
          <AlertTitle>{errorCopy(error)}</AlertTitle>
        </Alert>
      ) : (
        <ul className="flex flex-col">
          {visible.map((exception) => (
            <li
              className="flex items-start justify-between gap-3 border-b py-3 first:pt-0 last:border-b-0"
              key={exception.id}
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="font-medium text-sm">{KIND_LABELS[exception.kind]}</span>
                <span className="text-sm">{whenLabel(exception)}</span>
                {exception.reason ? (
                  <span className="text-muted-foreground text-sm">{exception.reason}</span>
                ) : null}
              </div>
              {canUpdate ? (
                <Button
                  aria-label={removeLabel(exception)}
                  disabled={removing === exception.id}
                  onClick={() => {
                    void handleRemove(exception)
                  }}
                  size="icon-sm"
                  variant="ghost"
                >
                  <Trash2Icon className="size-4" />
                </Button>
              ) : null}
            </li>
          ))}
          {visible.length === 0 ? (
            <li className="py-3 text-muted-foreground text-sm first:pt-0">
              No hay excepciones en los próximos 60 días.
            </li>
          ) : null}
        </ul>
      )}

      {canUpdate ? (
        <form
          className="flex flex-col gap-3 border-t pt-4"
          onSubmit={(event) => {
            void handleAdd(event)
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field>
              <FieldLabel htmlFor="exception-kind">Tipo</FieldLabel>
              <Select
                items={KIND_ITEMS}
                onValueChange={(value) => setKind(value ?? 'closed')}
                value={kind}
              >
                <SelectTrigger aria-label="Tipo de excepción" id="exception-kind">
                  <SelectValue />
                </SelectTrigger>
                <SelectPopup>
                  {KIND_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="exception-day">Fecha</FieldLabel>
              <Input
                id="exception-day"
                onChange={(event) => setDay(event.target.value)}
                type="date"
                value={day}
              />
            </Field>
            {kind === 'closed' ? null : (
              <>
                <Field>
                  <FieldLabel htmlFor="exception-opens">Desde</FieldLabel>
                  <Input
                    id="exception-opens"
                    onChange={(event) => setOpens(event.target.value)}
                    type="time"
                    value={opens}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="exception-closes">Hasta</FieldLabel>
                  <Input
                    id="exception-closes"
                    onChange={(event) => setCloses(event.target.value)}
                    type="time"
                    value={closes}
                  />
                </Field>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <Field className="min-w-48 flex-1">
              <FieldLabel htmlFor="exception-reason">Motivo</FieldLabel>
              <Input
                id="exception-reason"
                maxLength={200}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Congreso de estética"
                type="text"
                value={reason}
              />
            </Field>
            <ActionButton loading={pending} type="submit">
              Agregar excepción
            </ActionButton>
          </div>

          {issue ? (
            <Alert variant="error">
              <CircleAlertIcon className="size-4" />
              <AlertTitle>{issue}</AlertTitle>
            </Alert>
          ) : null}
        </form>
      ) : null}
    </FramePanel>
  )
}
