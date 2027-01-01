import { useEffect, useState } from 'react'
import type { AppointmentRow } from '@septima/shared'
import { APPOINTMENT_STATUS_LABELS } from '#/components/console/AppointmentDrawer.tsx'
import { dayOfInstant, formatTime, minutesOfDay } from '#/lib/agenda.ts'
import { errorCopy } from '#/lib/console-copy.ts'
import { loadClientAppointments } from '#/lib/console.ts'
import type { ConsoleResult } from '#/lib/console.ts'
import { formatDay } from '#/lib/format.ts'

/** El historial de citas de una clienta, de la más nueva a la más vieja. */
export default function ClientAppointments({ clientId }: { clientId: string }) {
  const [result, setResult] = useState<ConsoleResult<Array<AppointmentRow>> | null>(null)

  useEffect(() => {
    // Si la ficha se cierra antes de la respuesta, ya no hay dónde mostrarla.
    let open = true

    void loadClientAppointments({ data: { clientId } })
      .catch(() => ({ ok: false as const, error: 'offline' }))
      .then((loaded) => {
        if (open) {
          setResult(loaded)
        }
      })

    return () => {
      open = false
    }
  }, [clientId])

  const appointments = result?.ok ? [...result.data].reverse() : []
  const message = !result
    ? 'Cargando citas…'
    : !result.ok
      ? errorCopy(result.error)
      : 'Todavía no hay citas registradas.'

  return (
    <section className="grid gap-1 rounded-lg bg-brand-beige/40 p-3 text-sm">
      <h3 className="font-medium">Historial de citas</h3>
      {appointments.length > 0 ? (
        <ul className="grid list-none divide-y divide-border p-0">
          {appointments.map((appointment) => (
            <li className="flex justify-between gap-4 py-2" key={appointment.id}>
              <span className="grid min-w-0">
                <span className="break-words">{appointment.serviceName}</span>
                <span className="text-muted-foreground text-xs">
                  {formatDay(dayOfInstant(appointment.startsAt))},{' '}
                  {formatTime(minutesOfDay(appointment.startsAt))} · {appointment.professionalName}
                </span>
              </span>
              <span className="shrink-0">{APPOINTMENT_STATUS_LABELS[appointment.status]}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">{message}</p>
      )}
    </section>
  )
}
