import { useState } from 'react'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { todayInCostaRica } from '@septima/shared'
import type { AppointmentRow, PaymentCreate, PaymentRow } from '@septima/shared'
import { PlusIcon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import PaymentForm from '#/components/console/PaymentForm.tsx'
import PaymentsTable from '#/components/console/PaymentsTable.tsx'
import VoidPaymentDialog from '#/components/console/VoidPaymentDialog.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { Frame, FramePanel } from '#/components/ui/frame.tsx'
import { Input } from '#/components/ui/input.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import {
  loadAppointmentsWindow,
  loadPayments,
  registerPayment,
  voidPaymentRecord,
} from '#/lib/console.ts'
import { formatPrice } from '#/lib/format.ts'
import { paymentTotals, periodRanges } from '#/lib/payments.ts'

const PAGE_SIZE = 10

type PaymentSearch = { from?: string; to?: string; page?: number }

/** Sin nada elegido, el periodo va del primer día del mes a hoy. */
function withDefaults({ from, to }: PaymentSearch) {
  const today = todayInCostaRica()

  return { from: from ?? `${today.slice(0, 7)}-01`, to: to ?? today }
}

export const Route = createFileRoute('/console/payments')({
  validateSearch: (search): PaymentSearch => {
    const page = Math.trunc(Number(search.page))

    return {
      from: typeof search.from === 'string' ? search.from : undefined,
      to: typeof search.to === 'string' ? search.to : undefined,
      page: Number.isSafeInteger(page) && page > 1 ? page : undefined,
    }
  },
  beforeLoad: ({ context }) => {
    if (!context.session?.permissions.includes('payment:read')) {
      throw redirect({ to: '/console' })
    }
  },
  loaderDeps: ({ search }) => search,
  head: () => ({ meta: [{ title: 'Cobros · Séptima Beauty Clinic' }] }),
  loader: async ({ deps }) => {
    const period = withDefaults(deps)
    const ranges = periodRanges(period)
    const [payments, appointments] = await Promise.all([
      loadPayments({ data: ranges.payments }),
      // Las citas van solo para nombrar las líneas de los cobros que ya
      // existen: sin ellas la tabla diría identificadores en vez de personas.
      loadAppointmentsWindow({ data: ranges.appointments }),
    ])

    return { period, payments, appointments }
  },
  component: PaymentsPage,
})

function PaymentsPage() {
  const router = useRouter()
  const navigate = Route.useNavigate()
  const { session } = Route.useRouteContext()
  const { period, payments, appointments } = Route.useLoaderData()
  const { page = 1 } = Route.useSearch()
  const [from, setFrom] = useState(period.from)
  const [to, setTo] = useState(period.to)
  const [formOpen, setFormOpen] = useState(false)
  const [voidTarget, setVoidTarget] = useState<PaymentRow | null>(null)
  const [pending, setPending] = useState(false)
  const permissions = session?.permissions ?? []
  const canCreate = permissions.includes('payment:create')
  const canVoid = permissions.includes('payment:void')
  const isInvalid = to < from
  const rows = payments.ok ? payments.data : []
  const totals = paymentTotals(rows)
  // La página guardada puede quedar atrás cuando el periodo achica la lista, y
  // una tabla vacía se leería como que no hubo cobros.
  const pageCount = Math.max(Math.ceil(rows.length / PAGE_SIZE), 1)
  const currentPage = Math.min(page, pageCount)
  const shown = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const appointmentsById = new Map<string, AppointmentRow>(
    (appointments.ok ? appointments.data : []).map((appointment) => [appointment.id, appointment]),
  )

  async function handleCreate(fields: PaymentCreate) {
    const result = await registerPayment({ data: fields })

    if (result.ok) {
      setFormOpen(false)
      toastManager.add({ title: 'Cobro registrado', type: 'success' })
      await router.invalidate()
    }

    return result
  }

  async function handleVoid(reason: string) {
    if (!voidTarget) {
      return
    }

    setPending(true)

    try {
      const result = await voidPaymentRecord({ data: { id: voidTarget.id, reason } })

      if (!result.ok) {
        toastManager.add({ title: errorCopy(result.error), type: 'error' })
        return
      }

      setVoidTarget(null)
      toastManager.add({ title: 'Cobro anulado', type: 'success' })
      await router.invalidate()
    } catch {
      toastManager.add({ title: errorCopy('unexpected'), type: 'error' })
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <ConsoleHeader crumbs={[{ label: 'Cobros' }]} title="Cobros" />

      <div className="flex flex-1 flex-col gap-4 px-4 pb-8">
        <div className="flex flex-wrap items-end gap-3">
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              void navigate({ search: { from, to } })
            }}
          >
            <Field className="w-full sm:w-40">
              <FieldLabel htmlFor="payments-from">Desde</FieldLabel>
              <Input
                id="payments-from"
                onChange={(event) => setFrom(event.target.value)}
                required
                type="date"
                value={from}
              />
            </Field>
            <Field className="w-full sm:w-40">
              <FieldLabel htmlFor="payments-to">Hasta</FieldLabel>
              <Input
                id="payments-to"
                onChange={(event) => setTo(event.target.value)}
                required
                type="date"
                value={to}
              />
            </Field>
            <ActionButton disabled={isInvalid} type="submit">
              Ver el periodo
            </ActionButton>
          </form>

          {canCreate ? (
            <Button
              className="ms-auto border-brand-gold bg-brand-gold-light text-brand-ink hover:bg-brand-gold-light/80"
              onClick={() => setFormOpen(true)}
            >
              <PlusIcon className="size-4" strokeWidth={1.5} />
              Registrar cobro
            </Button>
          ) : null}
        </div>

        {isInvalid || !payments.ok ? (
          <ErrorAlert code={payments.ok ? 'invalid_period' : payments.error} />
        ) : (
          <>
            <Frame className="w-full bg-brand-beige/40">
              <FramePanel className="grid gap-4 sm:grid-cols-3">
                <div className="grid gap-1">
                  <span className="text-muted-foreground text-sm">Registrado en el periodo</span>
                  <span className="font-medium text-xl tabular-nums">
                    {formatPrice(totals.totalCents / 100)}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {totals.count === 1 ? '1 cobro' : `${totals.count} cobros`}
                  </span>
                </div>
                <div className="grid gap-1">
                  <span className="text-muted-foreground text-sm">Vigente</span>
                  <span className="font-medium text-xl tabular-nums">
                    {formatPrice(totals.activeCents / 100)}
                  </span>
                </div>
                <div className="grid gap-1">
                  <span className="text-muted-foreground text-sm">Anulado</span>
                  <span className="font-medium text-muted-foreground text-xl tabular-nums">
                    {formatPrice(totals.voidedCents / 100)}
                  </span>
                </div>
              </FramePanel>
            </Frame>

            {!appointments.ok ? <ErrorAlert code={appointments.error} /> : null}

            <PaymentsTable
              appointments={appointmentsById}
              canVoid={canVoid}
              emptyText="No hay cobros en este periodo."
              onPageChange={(next) => {
                void navigate({ search: { from: period.from, to: period.to, page: next } })
              }}
              onVoid={setVoidTarget}
              page={currentPage}
              pageSize={PAGE_SIZE}
              payments={shown}
              total={rows.length}
            />
          </>
        )}
      </div>

      {formOpen ? <PaymentForm onClose={() => setFormOpen(false)} onSubmit={handleCreate} /> : null}

      <VoidPaymentDialog
        key={voidTarget?.id ?? 'closed'}
        onConfirm={(reason) => {
          void handleVoid(reason)
        }}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setVoidTarget(null)
          }
        }}
        payment={voidTarget}
        pending={pending}
      />
    </>
  )
}
