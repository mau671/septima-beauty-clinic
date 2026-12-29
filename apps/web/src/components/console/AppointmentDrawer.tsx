import { useState } from 'react'
import type { AppointmentRow, AppointmentStatus, UserSummary } from '@septima/shared'
import ConsoleDrawer from '#/components/console/ConsoleDrawer.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { DrawerClose, DrawerFooter, DrawerPanel } from '#/components/ui/drawer.tsx'
import { Field, FieldDescription, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import {
  atMinutes,
  dayOfInstant,
  formatDayTitle,
  formatRange,
  formatTime,
  isDayKey,
  minutesOfDay,
  snapDown,
} from '#/lib/agenda.ts'
import type { ConsoleResult } from '#/lib/console.ts'
import { formatPrice } from '#/lib/format.ts'

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: 'Agendada',
  confirmed: 'Confirmada',
  done: 'Atendida',
  cancelled: 'Cancelada',
  no_show: 'No vino',
}

/** Los estados que todavía se pueden mover: una cita cancelada o pasada ya no ocupa. */
const ACTIVE = new Set<AppointmentStatus>(['scheduled', 'confirmed'])

/**
 * El panel de una cita: sus datos, lo que se puede hacer con ella y la nota.
 *
 * Las acciones por estado van como botones, no como un menú: son cuatro y
 * cambian poco. Reprogramar también está acá con fecha, hora y profesional,
 * para que mover una cita no dependa de arrastrarla.
 */
export default function AppointmentDrawer({
  appointment,
  professionals,
  slotMinutes,
  canUpdate,
  onClose,
  onStatus,
  onNotes,
  onReschedule,
  onCancel,
}: {
  appointment: AppointmentRow
  professionals: Array<UserSummary>
  slotMinutes: number
  canUpdate: boolean
  onClose: () => void
  onStatus: (status: AppointmentStatus) => Promise<ConsoleResult<AppointmentRow>>
  onNotes: (notes: string | null) => Promise<ConsoleResult<AppointmentRow>>
  onReschedule: (changes: {
    startsAt: string
    professionalId: string
  }) => Promise<ConsoleResult<AppointmentRow>>
  onCancel: () => void
}) {
  const start = new Date(appointment.startsAt)
  const [date, setDate] = useState(dayOfInstant(start))
  const [time, setTime] = useState(formatTime(minutesOfDay(start)))
  const [professionalId, setProfessionalId] = useState(appointment.professionalId)
  const [notes, setNotes] = useState(appointment.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const active = ACTIVE.has(appointment.status)
  const professionalItems = professionals.map((item) => ({ value: item.id, label: item.name }))
  const savedNotes = appointment.notes ?? ''

  async function run(action: () => Promise<ConsoleResult<AppointmentRow>>) {
    setBusy(true)
    setError(null)

    try {
      const result = await action()

      if (!result.ok) {
        setError(result.error)
      }
    } catch {
      setError('unexpected')
    } finally {
      setBusy(false)
    }
  }

  function reschedule() {
    const [hours = '', minutes = ''] = time.split(':')
    const at = snapDown(Number(hours) * 60 + Number(minutes), slotMinutes)

    // Una hora vacía o un día que no existe se avisan antes de salir a la API.
    if (!isDayKey(date) || time === '' || Number.isNaN(at)) {
      setError('invalid_body')
      return
    }

    void run(() =>
      onReschedule({
        startsAt: atMinutes(date, at).toISOString(),
        professionalId,
      }),
    )
  }

  return (
    <ConsoleDrawer
      description={`${appointment.serviceName} · ${formatDayTitle(dayOfInstant(start))}`}
      onClose={onClose}
      title={appointment.clientName}
    >
      <DrawerPanel className="grid gap-6">
        <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Servicio</dt>
          <dd>{appointment.serviceName}</dd>
          <dt className="text-muted-foreground">Profesional</dt>
          <dd>{appointment.professionalName}</dd>
          <dt className="text-muted-foreground">Hora</dt>
          <dd className="tabular-nums">
            {formatRange(minutesOfDay(start), minutesOfDay(new Date(appointment.endsAt)))}
          </dd>
          <dt className="text-muted-foreground">Precio</dt>
          <dd className="tabular-nums">{formatPrice(appointment.priceCents / 100)}</dd>
          <dt className="text-muted-foreground">Estado</dt>
          <dd>{APPOINTMENT_STATUS_LABELS[appointment.status]}</dd>
        </dl>

        {canUpdate && active ? (
          <section className="grid gap-2">
            <h2 className="font-medium text-sm">Cambiar el estado</h2>
            <div className="flex flex-wrap gap-2">
              {appointment.status === 'scheduled' ? (
                <Button
                  disabled={busy}
                  onClick={() => {
                    void run(() => onStatus('confirmed'))
                  }}
                  variant="outline"
                >
                  Confirmar cita
                </Button>
              ) : null}
              <Button
                disabled={busy}
                onClick={() => {
                  void run(() => onStatus('done'))
                }}
                variant="outline"
              >
                Marcar como atendida
              </Button>
              <Button
                disabled={busy}
                onClick={() => {
                  void run(() => onStatus('no_show'))
                }}
                variant="outline"
              >
                Marcar que no vino
              </Button>
              <Button disabled={busy} onClick={onCancel} variant="destructive-outline">
                Cancelar cita
              </Button>
            </div>
          </section>
        ) : null}

        {canUpdate && active ? (
          <section className="grid gap-3">
            <h2 className="font-medium text-sm">Reprogramar</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="appointment-date">Fecha</FieldLabel>
                <Input
                  disabled={busy}
                  id="appointment-date"
                  onChange={(event) => setDate(event.target.value)}
                  type="date"
                  value={date}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="appointment-time">Hora</FieldLabel>
                <Input
                  disabled={busy}
                  id="appointment-time"
                  onChange={(event) => setTime(event.target.value)}
                  step={slotMinutes * 60}
                  type="time"
                  value={time}
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="appointment-professional">Profesional</FieldLabel>
              <Select
                disabled={busy || professionalItems.length === 0}
                items={professionalItems}
                onValueChange={(value) => {
                  if (value !== null) {
                    setProfessionalId(value)
                  }
                }}
                value={professionalId}
              >
                <SelectTrigger id="appointment-professional">
                  <SelectValue />
                </SelectTrigger>
                <SelectPopup>
                  {professionalItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
              <FieldDescription>
                Al moverla se agenda de nuevo, y si el horario está tomado no cambia nada.
              </FieldDescription>
            </Field>
            <div>
              <Button disabled={busy} onClick={reschedule} variant="outline">
                Mover cita
              </Button>
            </div>
          </section>
        ) : null}

        <section className="grid gap-2">
          <Field>
            <FieldLabel htmlFor="appointment-notes">Nota</FieldLabel>
            <Textarea
              disabled={!canUpdate || busy}
              id="appointment-notes"
              maxLength={1000}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Lo que haya que recordar de esta cita"
              rows={3}
              value={notes}
            />
          </Field>
          {canUpdate ? (
            <div>
              <Button
                disabled={busy || notes.trim() === savedNotes.trim()}
                onClick={() => {
                  void run(() => onNotes(notes.trim() || null))
                }}
                variant="outline"
              >
                Guardar nota
              </Button>
            </div>
          ) : null}
        </section>

        <ErrorAlert code={error} />
      </DrawerPanel>

      <DrawerFooter>
        <DrawerClose render={<Button type="button" variant="outline" />}>Cerrar</DrawerClose>
      </DrawerFooter>
    </ConsoleDrawer>
  )
}
