import { useEffect, useState } from 'react'
import type {
  AppointmentCreate,
  AppointmentRow,
  Client,
  Service,
  UserSummary,
} from '@septima/shared'
import ActionButton from '#/components/console/ActionButton.tsx'
import ConsoleDrawer from '#/components/console/ConsoleDrawer.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Checkbox } from '#/components/ui/checkbox.tsx'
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
import {
  atMinutes,
  dayOfInstant,
  formatRange,
  formatTime,
  isDayKey,
  minutesOfDay,
  snapDown,
} from '#/lib/agenda.ts'
import type { ConsoleResult } from '#/lib/console.ts'
import { loadClients } from '#/lib/console.ts'
import { formatDuration, formatPrice } from '#/lib/format.ts'

const SEARCH_DELAY_MS = 300

/**
 * El panel de una cita nueva. Llega con el inicio ya puesto —el hueco donde se
 * soltó el puntero, o el próximo turno si se abrió desde el botón— y la
 * duración la pone el servicio elegido, que es lo que ocupa la agenda.
 *
 * La clienta se busca: el salón tiene muchas fichas y elegir de una lista
 * completa no se termina nunca.
 */
export default function AppointmentCreateDrawer({
  services,
  professionals,
  slotMinutes,
  canOverride,
  initialStart,
  initialMinutes,
  onClose,
  onCreate,
}: {
  services: Array<Service>
  professionals: Array<UserSummary>
  slotMinutes: number
  canOverride: boolean
  initialStart: Date
  initialMinutes: number
  onClose: () => void
  onCreate: (input: AppointmentCreate) => Promise<ConsoleResult<AppointmentRow>>
}) {
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<Array<Client>>([])
  const [searching, setSearching] = useState(true)
  const [client, setClient] = useState<Client | null>(null)
  const [serviceId, setServiceId] = useState<string | null>(services.at(0)?.id ?? null)
  const [professionalId, setProfessionalId] = useState<string | null>(
    professionals.at(0)?.id ?? null,
  )
  const [date, setDate] = useState(dayOfInstant(initialStart))
  const [time, setTime] = useState(formatTime(minutesOfDay(initialStart)))
  const [override, setOverride] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const service = services.find((item) => item.id === serviceId) ?? null
  const duration = service?.durationMinutes ?? initialMinutes
  // El catálogo dice quién atiende qué: se ofrecen solo esas profesionales.
  const offered = service?.professionalIds ?? []
  const options = professionals.filter((item) => offered.length === 0 || offered.includes(item.id))
  const serviceItems = services.map((item) => ({
    value: item.id,
    label: `${item.name} · ${formatDuration(item.durationMinutes)}`,
  }))
  const professionalItems = options.map((item) => ({ value: item.id, label: item.name }))
  const chosenProfessional = options.some((item) => item.id === professionalId)
    ? professionalId
    : (options.at(0)?.id ?? null)
  const start = startMinutes(date, time, slotMinutes)

  /*
   * La búsqueda espera a que se deje de escribir: cada tecla es un viaje a la
   * API y la lista se arma con lo último que quedó escrito.
   */
  useEffect(() => {
    let live = true

    const timer = setTimeout(() => {
      loadClients({ data: { q: query.trim(), page: 1 } })
        .then((result) => {
          if (live) {
            setFound(result.ok ? result.data.clients : [])
            setSearching(false)
          }
        })
        .catch(() => {
          if (live) {
            setSearching(false)
          }
        })
    }, SEARCH_DELAY_MS)

    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [query])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (!client || !serviceId || !chosenProfessional) {
      setError('invalid_body')
      return
    }

    if (start === null) {
      setError('invalid_body')
      return
    }

    setBusy(true)

    try {
      const result = await onCreate({
        clientId: client.id,
        serviceId,
        professionalId: chosenProfessional,
        startsAt: atMinutes(date, start).toISOString(),
        notes: null,
        override,
      })

      if (!result.ok) {
        setError(result.error)
        return
      }

      onClose()
    } catch {
      setError('unexpected')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConsoleDrawer
      description="La clienta, el servicio y la profesional. La duración la pone el servicio."
      onClose={onClose}
      title="Agendar cita"
    >
      <form
        className="contents"
        onSubmit={(event) => {
          void submit(event)
        }}
      >
        <DrawerPanel className="grid gap-5">
          <Field>
            <FieldLabel htmlFor="appointment-client">Clienta</FieldLabel>
            {client ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
                <span className="grid">
                  <span className="text-sm">{client.fullName}</span>
                  {client.phone ? (
                    <span className="text-muted-foreground text-xs">{client.phone}</span>
                  ) : null}
                </span>
                <Button
                  disabled={busy}
                  onClick={() => setClient(null)}
                  size="xs"
                  type="button"
                  variant="outline"
                >
                  Cambiar clienta
                </Button>
              </div>
            ) : (
              <>
                <Input
                  aria-label="Buscar clienta"
                  autoComplete="off"
                  disabled={busy}
                  id="appointment-client"
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setSearching(true)
                  }}
                  placeholder="Nombre, teléfono o correo"
                  type="search"
                  value={query}
                />
                <div className="max-h-44 overflow-y-auto rounded-lg border border-border">
                  {found.length === 0 ? (
                    <p className="px-3 py-2 text-muted-foreground text-sm">
                      {searching ? 'Buscando…' : 'Ninguna clienta coincide con la búsqueda.'}
                    </p>
                  ) : (
                    found.map((item) => (
                      <button
                        className="flex w-full items-center justify-between gap-2 border-b border-border px-3 py-2 text-start text-sm last:border-b-0 hover:bg-accent"
                        key={item.id}
                        onClick={() => setClient(item)}
                        type="button"
                      >
                        <span>{item.fullName}</span>
                        <span className="text-muted-foreground text-xs">{item.phone ?? ''}</span>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="appointment-service">Servicio</FieldLabel>
            <Select
              disabled={busy || serviceItems.length === 0}
              items={serviceItems}
              onValueChange={setServiceId}
              value={serviceId}
            >
              <SelectTrigger id="appointment-service">
                <SelectValue placeholder="Elegí un servicio" />
              </SelectTrigger>
              <SelectPopup>
                {serviceItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
            <FieldDescription>
              {service
                ? `${formatDuration(service.durationMinutes)} · ${formatPrice(service.priceCents / 100)}`
                : 'Todavía no hay servicios publicados en el catálogo.'}
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="appointment-professional-new">Profesional</FieldLabel>
            <Select
              disabled={busy || professionalItems.length === 0}
              items={professionalItems}
              onValueChange={setProfessionalId}
              value={chosenProfessional}
            >
              <SelectTrigger id="appointment-professional-new">
                <SelectValue placeholder="Elegí una profesional" />
              </SelectTrigger>
              <SelectPopup>
                {professionalItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
            {professionalItems.length === 0 ? (
              <FieldDescription>
                Ninguna profesional atiende este servicio, elige otro.
              </FieldDescription>
            ) : null}
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel htmlFor="appointment-start-date">Fecha</FieldLabel>
              <Input
                disabled={busy}
                id="appointment-start-date"
                onChange={(event) => setDate(event.target.value)}
                required
                type="date"
                value={date}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="appointment-start-time">Hora</FieldLabel>
              <Input
                disabled={busy}
                id="appointment-start-time"
                onChange={(event) => setTime(event.target.value)}
                required
                step={slotMinutes * 60}
                type="time"
                value={time}
              />
            </Field>
          </div>

          <p className="text-muted-foreground text-sm tabular-nums">
            {start === null
              ? 'Revisá la fecha y la hora.'
              : `De ${formatRange(start, start + duration)} · ${formatDuration(duration)}`}
          </p>

          {canOverride ? (
            <label className="flex items-start gap-2 text-sm">
              <Checkbox
                aria-label="Agendar fuera del horario"
                checked={override}
                onCheckedChange={setOverride}
                disabled={busy}
              />
              Agendar fuera del horario o sin la anticipación mínima.
            </label>
          ) : null}

          <ErrorAlert code={error} />
        </DrawerPanel>

        <DrawerFooter>
          <DrawerClose render={<Button type="button" variant="outline" />}>Cancelar</DrawerClose>
          <ActionButton
            disabled={!client || !serviceId || !chosenProfessional || start === null}
            loading={busy}
            type="submit"
          >
            Agendar cita
          </ActionButton>
        </DrawerFooter>
      </form>
    </ConsoleDrawer>
  )
}

/** La hora del formulario como minutos del día, alineada a la grilla de la agenda. */
function startMinutes(date: string, time: string, slotMinutes: number): number | null {
  const [hours = '', minutes = ''] = time.split(':')
  const value = Number(hours) * 60 + Number(minutes)

  if (!isDayKey(date) || time === '' || Number.isNaN(value)) {
    return null
  }

  return snapDown(value, slotMinutes)
}
