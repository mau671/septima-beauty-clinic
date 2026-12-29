import { useState } from 'react'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { DEFAULT_MIN_ADVANCE_MINUTES, DEFAULT_SLOT_MINUTES } from '@septima/shared'
import type {
  AppointmentCreate,
  AppointmentRow,
  AppointmentStatus,
  UserSummary,
} from '@septima/shared'
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from 'lucide-react'
import AppointmentCalendar from '#/components/console/AppointmentCalendar.tsx'
import type { PendingMove } from '#/components/console/AppointmentCalendar.tsx'
import AppointmentCreateDrawer from '#/components/console/AppointmentCreateDrawer.tsx'
import AppointmentDrawer from '#/components/console/AppointmentDrawer.tsx'
import ConfirmDialog from '#/components/console/ConfirmDialog.tsx'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import OptionSelect from '#/components/console/OptionSelect.tsx'
import { Button } from '#/components/ui/button.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import {
  addDays,
  atMinutes,
  dayOfInstant,
  formatDayMonth,
  formatDayTitle,
  formatRange,
  formatWeekTitle,
  isDayKey,
  minutesOfDay,
  nextSlot,
  startOfDay,
  today,
  weekDays,
} from '#/lib/agenda.ts'
import { errorCopy } from '#/lib/console-copy.ts'
import { loadAgenda, rescheduleAppointment, scheduleAppointment } from '#/lib/console.ts'

const ALL_PROFESSIONALS = 'all'

/** Lo que se dice al cambiar el estado de una cita: la cosa y el verbo en pasado. */
const STATUS_TOASTS: Record<AppointmentStatus, string> = {
  scheduled: 'Cita agendada',
  confirmed: 'Cita confirmada',
  done: 'Cita marcada como atendida',
  cancelled: 'Cita cancelada',
  no_show: 'Cita marcada como no vino',
}

type AgendaSearch = { view?: 'day'; day?: string; professional?: string }

export const Route = createFileRoute('/console/appointments')({
  validateSearch: (search): AgendaSearch => ({
    // Solo se escribe cuando no es la semana: la URL limpia es la vista de siempre.
    view: search.view === 'day' ? 'day' : undefined,
    day: typeof search.day === 'string' && isDayKey(search.day) ? search.day : undefined,
    professional:
      typeof search.professional === 'string' && search.professional !== ''
        ? search.professional
        : undefined,
  }),
  beforeLoad: ({ context }) => {
    if (!context.session?.permissions.includes('appointment:read')) {
      throw redirect({ to: '/console' })
    }
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const days = deps.view === 'day' ? [deps.day ?? today()] : weekDays(deps.day ?? today())
    const first = days.at(0) ?? today()
    // La API pide el rango en instantes y la disponibilidad en días: los dos
    // salen del mismo día del panel, así la grilla y las ventanas coinciden.
    const result = await loadAgenda({
      data: {
        from: startOfDay(first).toISOString(),
        to: startOfDay(addDays(first, days.length)).toISOString(),
        day: first,
        days: days.length,
        professionalId: deps.professional,
      },
    })

    return { days, result }
  },
  head: () => ({ meta: [{ title: 'Agenda · Séptima Beauty Clinic' }] }),
  component: AppointmentsPage,
})

function AppointmentsPage() {
  const router = useRouter()
  const navigate = Route.useNavigate()
  const { session } = Route.useRouteContext()
  const { days, result } = Route.useLoaderData()
  const search = Route.useSearch()
  const [openId, setOpenId] = useState<string | null>(null)
  const [draft, setDraft] = useState<{ startsAt: string; minutes: number } | null>(null)
  const [cancelTarget, setCancelTarget] = useState<AppointmentRow | null>(null)
  const [pending, setPending] = useState(false)
  const [moveError, setMoveError] = useState<string | null>(null)
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null)
  const permissions = session?.permissions ?? []
  const canCreate = permissions.includes('appointment:create')
  const canUpdate = permissions.includes('appointment:update')
  const canOverride = permissions.includes('appointment:override')
  const view = search.view === 'day' ? 'day' : 'week'
  const first = days.at(0) ?? today()
  const last = days.at(-1) ?? first
  const title = view === 'week' ? formatWeekTitle(first, last) : formatDayTitle(first)
  const appointments = result.ok ? result.data.appointments : []
  // Una cita cancelada liberó el horario, así que no se dibuja: la grilla
  // muestra lo que ocupa, y lo que pasó se consulta en la ficha.
  const agenda = appointments.filter((item) => item.status !== 'cancelled')
  const services = result.ok ? result.data.services : []
  const professionals = result.ok ? result.data.professionals : []
  const settings = {
    slotMinutes: result.ok ? result.data.settings.slotMinutes : DEFAULT_SLOT_MINUTES,
    minAdvanceMinutes: result.ok ? result.data.minAdvanceMinutes : DEFAULT_MIN_ADVANCE_MINUTES,
  }
  const opened = appointments.find((item) => item.id === openId) ?? null
  const professionalItems = [
    { value: ALL_PROFESSIONALS, label: 'Todas las profesionales' },
    ...professionals.map((item) => ({ value: item.id, label: item.name })),
  ]

  function goTo(day: string) {
    void navigate({ search: { ...search, day } })
  }

  function movePeriod(step: number) {
    goTo(addDays(first, step * days.length))
  }

  function changeView(next: 'week' | 'day') {
    void navigate({
      search: { ...search, view: next === 'day' ? 'day' : undefined, day: first },
    })
  }

  /** Abre el panel de una cita nueva en el próximo turno, sin depender del puntero. */
  function createFromButton() {
    const slot = nextSlot(new Date(), settings)

    setDraft({
      startsAt: atMinutes(slot.day, slot.minutes).toISOString(),
      minutes: settings.slotMinutes,
    })
  }

  async function handleCreate(input: AppointmentCreate) {
    const saved = await scheduleAppointment({ data: input })

    if (saved.ok) {
      toastManager.add({ title: 'Cita agendada', type: 'success' })
      await router.invalidate()
    }

    return saved
  }

  async function changeStatus(appointment: AppointmentRow, status: AppointmentStatus) {
    const saved = await rescheduleAppointment({
      data: { id: appointment.id, changes: { status } },
    })

    if (saved.ok) {
      toastManager.add({ title: STATUS_TOASTS[status], type: 'success' })
      await router.invalidate()
    }

    return saved
  }

  async function saveNotes(appointment: AppointmentRow, notes: string | null) {
    const saved = await rescheduleAppointment({ data: { id: appointment.id, changes: { notes } } })

    if (saved.ok) {
      toastManager.add({ title: 'Nota guardada', type: 'success' })
      await router.invalidate()
    }

    return saved
  }

  async function reprogram(
    appointment: AppointmentRow,
    changes: { startsAt: string; professionalId: string },
  ) {
    const saved = await rescheduleAppointment({ data: { id: appointment.id, changes } })

    if (saved.ok) {
      toastManager.add({ title: 'Cita reprogramada', type: 'success' })
      await router.invalidate()
    }

    return saved
  }

  /**
   * Arrastrar una cita es moverla: se pinta en su lugar nuevo mientras la API
   * responde y, si el horario ya está tomado, vuelve sola a donde estaba.
   */
  async function moveAppointment(appointment: AppointmentRow, startsAt: string) {
    setMoveError(null)
    setPendingMove({ id: appointment.id, startsAt, professionalId: appointment.professionalId })

    const saved = await rescheduleAppointment({
      data: { id: appointment.id, changes: { startsAt } },
    })

    if (!saved.ok) {
      setPendingMove(null)
      setMoveError(saved.error)
      return
    }

    await router.invalidate()
    setPendingMove(null)
    toastManager.add({ title: 'Cita movida', type: 'success' })
  }

  async function cancelAppointment() {
    if (!cancelTarget || pending) {
      return
    }

    setPending(true)

    const saved = await rescheduleAppointment({
      data: { id: cancelTarget.id, changes: { status: 'cancelled' } },
    })

    setPending(false)
    setCancelTarget(null)

    if (!saved.ok) {
      toastManager.add({ title: errorCopy(saved.error), type: 'error' })
      return
    }

    setOpenId(null)
    toastManager.add({ title: 'Cita cancelada', type: 'success' })
    await router.invalidate()
  }

  /** Las profesionales que atienden el servicio de la cita, más la que ya la tiene. */
  function professionalsOf(appointment: AppointmentRow): Array<UserSummary> {
    const service = services.find((item) => item.id === appointment.serviceId)
    const offered = service?.professionalIds ?? []

    if (offered.length === 0) {
      return professionals
    }

    return professionals.filter(
      (item) => offered.includes(item.id) || item.id === appointment.professionalId,
    )
  }

  return (
    <>
      <ConsoleHeader crumbs={[{ label: 'Agenda' }]} title="Agenda" />

      <div className="flex flex-1 flex-col gap-4 px-4 pb-8">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <Button
              aria-label="Periodo anterior"
              onClick={() => movePeriod(-1)}
              size="icon-sm"
              variant="outline"
            >
              <ChevronLeftIcon className="size-4" strokeWidth={1.5} />
            </Button>
            <Button onClick={() => goTo(today())} size="sm" variant="outline">
              Hoy
            </Button>
            <Button
              aria-label="Periodo siguiente"
              onClick={() => movePeriod(1)}
              size="icon-sm"
              variant="outline"
            >
              <ChevronRightIcon className="size-4" strokeWidth={1.5} />
            </Button>
          </div>
          <h2 aria-live="polite" className="font-medium text-base">
            {title}
          </h2>
          <div className="ms-auto flex flex-wrap items-center gap-2">
            <OptionSelect
              aria-label="Filtrar por profesional"
              className="sm:w-52"
              items={professionalItems}
              onValueChange={(value) => {
                void navigate({
                  search: {
                    ...search,
                    professional: value === ALL_PROFESSIONALS ? undefined : (value ?? undefined),
                  },
                })
              }}
              value={search.professional ?? ALL_PROFESSIONALS}
            />
            <div className="flex items-center gap-1">
              <Button
                aria-pressed={view === 'week'}
                onClick={() => changeView('week')}
                size="sm"
                variant={view === 'week' ? 'secondary' : 'outline'}
              >
                Semana
              </Button>
              <Button
                aria-pressed={view === 'day'}
                onClick={() => changeView('day')}
                size="sm"
                variant={view === 'day' ? 'secondary' : 'outline'}
              >
                Día
              </Button>
            </div>
            {canCreate ? (
              <Button
                className="border-brand-gold bg-brand-gold-light text-brand-ink hover:bg-brand-gold-light/80"
                onClick={createFromButton}
              >
                <PlusIcon className="size-4" strokeWidth={1.5} />
                Agendar cita
              </Button>
            ) : null}
          </div>
        </div>

        {!canCreate && !canUpdate ? (
          <p className="text-muted-foreground text-sm">
            Tu rol permite ver la agenda y no cambiarla.
          </p>
        ) : null}

        <ErrorAlert code={moveError} />

        {result.ok ? (
          <>
            <p className="text-muted-foreground text-sm">
              {agenda.length === 0
                ? `Sin citas en ${view === 'week' ? 'la semana' : 'el día'}`
                : `${agenda.length} ${agenda.length === 1 ? 'cita' : 'citas'} en ${
                    view === 'week' ? 'la semana' : 'el día'
                  }`}
            </p>
            <AppointmentCalendar
              appointments={agenda}
              busy={result.data.busy}
              canCreate={canCreate}
              canUpdate={canUpdate}
              days={days}
              exceptions={result.data.exceptions}
              onCreate={(startsAt, minutes) => {
                setDraft({ startsAt, minutes })
              }}
              onMove={(appointment, startsAt) => {
                void moveAppointment(appointment, startsAt)
              }}
              onOpen={(appointment) => setOpenId(appointment.id)}
              pendingMove={pendingMove}
              ranges={result.data.ranges}
              slotMinutes={settings.slotMinutes}
              view={view}
              windows={result.data.windows}
            />
          </>
        ) : (
          <ErrorAlert code={result.error} />
        )}
      </div>

      {draft ? (
        <AppointmentCreateDrawer
          canOverride={canOverride}
          initialMinutes={draft.minutes}
          initialStart={new Date(draft.startsAt)}
          key={draft.startsAt}
          onClose={() => setDraft(null)}
          onCreate={handleCreate}
          professionals={professionals}
          services={services}
          slotMinutes={settings.slotMinutes}
        />
      ) : null}

      {opened ? (
        <AppointmentDrawer
          appointment={opened}
          canUpdate={canUpdate}
          key={opened.id}
          onCancel={() => setCancelTarget(opened)}
          onClose={() => setOpenId(null)}
          onNotes={(notes) => saveNotes(opened, notes)}
          onReschedule={(changes) => reprogram(opened, changes)}
          onStatus={(status) => changeStatus(opened, status)}
          professionals={professionalsOf(opened)}
          slotMinutes={settings.slotMinutes}
        />
      ) : null}

      <ConfirmDialog
        confirmLabel="Cancelar cita"
        description={
          cancelTarget
            ? `Se cancela la cita de ${cancelTarget.clientName}, ${cancelTarget.serviceName} del ${formatDayMonth(dayOfInstant(cancelTarget.startsAt))}, de ${formatRange(minutesOfDay(cancelTarget.startsAt), minutesOfDay(cancelTarget.endsAt))}, y el horario queda libre.`
            : ''
        }
        key={cancelTarget?.id ?? 'closed'}
        onConfirm={() => {
          void cancelAppointment()
        }}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setCancelTarget(null)
          }
        }}
        open={cancelTarget !== null}
        pending={pending}
        title={`Cancelar la cita de ${cancelTarget?.clientName ?? 'esta clienta'}`}
      />
    </>
  )
}
