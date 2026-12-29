import { useEffect, useState } from 'react'
import { paymentCreateSchema, todayInCostaRica } from '@septima/shared'
import type { AppointmentRow, PaymentCreate, PaymentMethod, PaymentRow } from '@septima/shared'
import { PlusIcon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import ConsoleDrawer from '#/components/console/ConsoleDrawer.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import OptionSelect from '#/components/console/OptionSelect.tsx'
import { TextAreaField, TextField } from '#/components/console/TextField.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { DrawerClose, DrawerFooter, DrawerPanel } from '#/components/ui/drawer.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import { NumberField, NumberFieldGroup, NumberFieldInput } from '#/components/ui/number-field.tsx'
import type { ConsoleResult } from '#/lib/console.ts'
import { loadAppointmentsWindow, loadPayments } from '#/lib/console.ts'
import { formatPrice } from '#/lib/format.ts'
import {
  PAYMENT_METHOD_ITEMS,
  appointmentLabel,
  dayOf,
  paidByAppointment,
  registrationWindow,
  startOfDay,
} from '#/lib/payments.ts'

/** Una línea mientras se arma el cobro, antes de viajar como céntimos. */
type LineDraft = {
  key: string
  kind: 'appointment' | 'concept'
  appointmentId: string | null
  concept: string
  /** En colones, que es como se escribe en el panel. */
  amount: number | null
}

type Agenda = {
  /** El día del cobro con el que se pidió la ventana. */
  day: string
  appointments: ReadonlyArray<AppointmentRow>
  paid: ReadonlyMap<string, number>
}

/**
 * Un cobro se arma con sus líneas: una cita ya agendada o un concepto suelto
 * con su monto. El total se ve mientras se escribe y viaja en céntimos a la API.
 *
 * Como el pago puede ser parcial, una cita ya cobrada se puede volver a elegir:
 * la seña y el saldo son dos cobros y la pantalla lo cuenta, no lo impide.
 */
export default function PaymentForm({
  onSubmit,
  onClose,
}: {
  onSubmit: (fields: PaymentCreate) => Promise<ConsoleResult<PaymentRow>>
  onClose: () => void
}) {
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [day, setDay] = useState(todayInCostaRica)
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [query, setQuery] = useState('')
  const [lines, setLines] = useState<Array<LineDraft>>([])
  const [agenda, setAgenda] = useState<Agenda | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  // La ventana depende del día del cobro: un cobro de ayer puede pagar una cita
  // de la semana pasada, así que se vuelve a pedir cuando cambia la fecha.
  useEffect(() => {
    let alive = true
    const range = registrationWindow(day)

    Promise.all([loadAppointmentsWindow({ data: range }), loadPayments({ data: range })])
      .then(([appointments, payments]) => {
        if (!alive) {
          return
        }

        if (!appointments.ok) {
          setError(appointments.error)
          return
        }

        if (!payments.ok) {
          setError(payments.error)
          return
        }

        setAgenda({
          day,
          appointments: appointments.data,
          paid: paidByAppointment(payments.data),
        })
        setError(null)
      })
      .catch(() => {
        if (alive) {
          setError('offline')
        }
      })

    return () => {
      alive = false
    }
  }, [day])

  // Mientras la agenda cargada sea de otro día se lee como que todavía carga,
  // así el panel no ofrece citas de una fecha con la que ya no se está cobrando.
  const loaded = agenda?.day === day ? agenda : null
  const appointments = loaded?.appointments ?? []
  const paid = loaded?.paid
  const loading = loaded === null
  const booking = query.trim().toLowerCase()
  const candidates = appointments
    .filter((appointment) => appointment.status !== 'cancelled')
    // Sin búsqueda se ofrecen las del día; con un nombre, las de la clienta en
    // toda la ventana, que es donde suele estar la cita que viene a pagar.
    .filter((appointment) =>
      booking
        ? appointment.clientName.toLowerCase().includes(booking)
        : dayOf(appointment.startsAt) === day,
    )
    .sort((left, right) => left.startsAt.localeCompare(right.startsAt))
  const appointmentItems = candidates.map((appointment) => ({
    value: appointment.id,
    label: appointmentLabel(appointment),
  }))
  const hasAppointmentLine = lines.some((line) => line.kind === 'appointment')
  const totalCents = lines.reduce((sum, line) => sum + Math.round((line.amount ?? 0) * 100), 0)

  function updateLine(key: string, changes: Partial<LineDraft>) {
    setLines((old) => old.map((line) => (line.key === key ? { ...line, ...changes } : line)))
  }

  function addLine(kind: LineDraft['kind']) {
    setNotice(null)
    setLines((old) => [
      ...old,
      { key: crypto.randomUUID(), kind, appointmentId: null, concept: '', amount: null },
    ])
  }

  function removeLine(key: string) {
    setNotice(null)
    setLines((old) => old.filter((line) => line.key !== key))
  }

  function chooseAppointment(key: string, appointmentId: string | null) {
    const appointment = appointments.find((item) => item.id === appointmentId)
    const collected = appointmentId ? (paid?.get(appointmentId) ?? 0) : 0
    const pendingCents = appointment ? appointment.priceCents - collected : 0

    updateLine(key, {
      appointmentId,
      // Arranca con lo que falta cobrar, que es lo que se cobra casi siempre, y
      // con el precio entero cuando la cita todavía no tiene nada cobrado.
      amount: appointment ? (pendingCents > 0 ? pendingCents : appointment.priceCents) / 100 : null,
    })
  }

  /** Lo que la cita ya tiene cobrado, para no cobrar dos veces lo mismo. */
  function collectedCopy(appointmentId: string): string | null {
    const appointment = appointments.find((item) => item.id === appointmentId)
    const collected = paid?.get(appointmentId) ?? 0

    if (!appointment) {
      return null
    }

    return collected > 0
      ? `Precio ${formatPrice(appointment.priceCents / 100)} · ya tiene ${formatPrice(collected / 100)} cobrados`
      : `Precio ${formatPrice(appointment.priceCents / 100)}`
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)

    if (pending) {
      return
    }

    if (lines.length === 0) {
      setNotice('Agrega al menos una línea al cobro, con una cita o un concepto.')
      return
    }

    const parsed = paymentCreateSchema.safeParse({
      method,
      reference: reference.trim() || null,
      // Un cobro de hoy lleva la hora en que se registra; el de otro día, su
      // arranque, porque el panel solo pregunta la fecha.
      paidAt: day === todayInCostaRica() ? new Date().toISOString() : startOfDay(day),
      notes: notes.trim() || null,
      lines: lines.map((line) => ({
        appointmentId: line.kind === 'appointment' ? line.appointmentId : null,
        concept: line.kind === 'concept' ? line.concept.trim() || null : null,
        amountCents: Math.round((line.amount ?? 0) * 100),
      })),
    })

    if (!parsed.success) {
      setNotice('Cada línea necesita su cita o su concepto y un monto mayor que cero.')
      return
    }

    setPending(true)

    try {
      const result = await onSubmit(parsed.data)

      if (!result.ok) {
        setError(result.error)
      }
    } catch {
      setError('offline')
    } finally {
      setPending(false)
    }
  }

  return (
    <ConsoleDrawer
      description="El medio de pago, el día y lo que cubre este cobro."
      onClose={onClose}
      title="Registrar cobro"
    >
      <form
        className="contents"
        onChange={() => setNotice(null)}
        onSubmit={(event) => {
          void submit(event)
        }}
      >
        <DrawerPanel className="grid gap-5">
          <Field>
            <FieldLabel>Medio de pago</FieldLabel>
            <OptionSelect
              aria-label="Medio de pago"
              items={PAYMENT_METHOD_ITEMS}
              onValueChange={(value) => {
                if (value) {
                  setMethod(value)
                }
              }}
              value={method}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="payment-day">Fecha</FieldLabel>
            <Input
              id="payment-day"
              max={todayInCostaRica()}
              onChange={(event) => setDay(event.target.value)}
              required
              type="date"
              value={day}
            />
          </Field>
          <TextField
            id="payment-reference"
            label="Referencia"
            maxLength={120}
            onChange={setReference}
            placeholder="Número de comprobante, últimos dígitos"
            value={reference}
          />
          <TextAreaField
            id="payment-notes"
            label="Nota"
            maxLength={1000}
            onChange={setNotes}
            rows={2}
            value={notes}
          />

          <fieldset className="grid gap-3">
            <legend className="font-medium text-sm">Líneas del cobro</legend>

            {hasAppointmentLine ? (
              <Field>
                <FieldLabel htmlFor="payment-client">Buscar por clienta</FieldLabel>
                <Input
                  id="payment-client"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="El nombre de la clienta, o déjalo vacío para ver las citas del día"
                  type="search"
                  value={query}
                />
                {loading ? (
                  <p className="text-muted-foreground text-sm">Cargando las citas.</p>
                ) : candidates.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    {booking
                      ? 'No hay citas con esa clienta en la ventana de cobro.'
                      : 'No hay citas agendadas para ese día.'}
                  </p>
                ) : null}
              </Field>
            ) : null}

            {lines.map((line) => {
              const collected = line.appointmentId ? collectedCopy(line.appointmentId) : null

              return (
                <div className="grid gap-3 rounded-xl border bg-background p-3" key={line.key}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm">
                      {line.kind === 'appointment' ? 'Cita agendada' : 'Concepto suelto'}
                    </span>
                    <Button
                      aria-label="Quitar línea"
                      disabled={pending}
                      onClick={() => removeLine(line.key)}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      Quitar
                    </Button>
                  </div>

                  {line.kind === 'appointment' ? (
                    <Field>
                      <FieldLabel htmlFor={`line-${line.key}-appointment`}>Cita</FieldLabel>
                      <OptionSelect
                        aria-label="Cita del cobro"
                        disabled={loading}
                        id={`line-${line.key}-appointment`}
                        items={appointmentItems}
                        onValueChange={(value) => chooseAppointment(line.key, value)}
                        placeholder="Elige la cita"
                        value={line.appointmentId}
                      />
                      {collected ? (
                        <p className="text-muted-foreground text-sm">{collected}</p>
                      ) : null}
                    </Field>
                  ) : (
                    <TextField
                      id={`line-${line.key}-concept`}
                      label="Concepto"
                      maxLength={120}
                      onChange={(value) => updateLine(line.key, { concept: value })}
                      placeholder="Producto de mostrador, propina"
                      value={line.concept}
                    />
                  )}

                  <Field>
                    <FieldLabel htmlFor={`line-${line.key}-amount`}>Monto</FieldLabel>
                    <NumberField
                      format={{ maximumFractionDigits: 2 }}
                      id={`line-${line.key}-amount`}
                      locale="es-CR"
                      max={1_000_000_000}
                      min={0.01}
                      onValueChange={(value) => updateLine(line.key, { amount: value })}
                      required
                      step={0.01}
                      value={line.amount}
                    >
                      <NumberFieldGroup>
                        <NumberFieldInput />
                      </NumberFieldGroup>
                    </NumberField>
                  </Field>
                </div>
              )
            })}

            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => addLine('appointment')}
                size="sm"
                type="button"
                variant="outline"
              >
                <PlusIcon className="size-4" strokeWidth={1.5} />
                Agregar cita
              </Button>
              <Button onClick={() => addLine('concept')} size="sm" type="button" variant="outline">
                <PlusIcon className="size-4" strokeWidth={1.5} />
                Agregar concepto
              </Button>
            </div>

            <div className="flex items-center justify-between border-border border-t pt-3">
              <span className="text-muted-foreground text-sm">Total del cobro</span>
              <span className="font-medium tabular-nums">{formatPrice(totalCents / 100)}</span>
            </div>

            <p className="text-muted-foreground text-sm">
              Una seña y el resto se registran como dos cobros, cada uno con lo que se pagó ese día.
            </p>
          </fieldset>

          {notice ? (
            <Alert variant="error">
              <AlertTitle>{notice}</AlertTitle>
            </Alert>
          ) : null}
          <ErrorAlert code={error} />
        </DrawerPanel>

        <DrawerFooter>
          <DrawerClose render={<Button type="button" variant="outline" />}>Cancelar</DrawerClose>
          <ActionButton loading={pending} type="submit">
            Registrar cobro
          </ActionButton>
        </DrawerFooter>
      </form>
    </ConsoleDrawer>
  )
}
