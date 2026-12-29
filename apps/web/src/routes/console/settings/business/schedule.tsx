import { createFileRoute, redirect } from '@tanstack/react-router'
import BusinessSchedule from '#/components/console/BusinessSchedule.tsx'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import SettingsTabs from '#/components/console/SettingsTabs.tsx'
import { loadSchedule, loadScheduleExceptions, loadUsers } from '#/lib/console.ts'

/**
 * Cuántas semanas hacia adelante se listan las excepciones del calendario. Es
 * una ventana y no todo el historial: lo que pasó no se administra, y lo que
 * viene se carga con semanas de anticipación.
 */
const EXCEPTION_WINDOW_DAYS = 60

const DAY_MS = 86_400_000

export const Route = createFileRoute('/console/settings/business/schedule')({
  beforeLoad: ({ context }) => {
    if (!context.session?.permissions.includes('schedule:read')) {
      throw redirect({ to: '/console' })
    }
  },
  head: () => ({ meta: [{ title: 'Horario · Séptima Beauty Clinic' }] }),
  loader: async () => {
    const now = Date.now()
    const [schedule, users, exceptions] = await Promise.all([
      loadSchedule(),
      loadUsers(),
      loadScheduleExceptions({
        data: {
          from: new Date(now).toISOString(),
          to: new Date(now + EXCEPTION_WINDOW_DAYS * DAY_MS).toISOString(),
        },
      }),
    ])

    return { schedule, users, exceptions }
  },
  component: SchedulePage,
})

function SchedulePage() {
  const { session } = Route.useRouteContext()
  const { schedule, users, exceptions } = Route.useLoaderData()

  return (
    <>
      <ConsoleHeader
        crumbs={[{ label: 'Configuración', to: '/console/settings' }, { label: 'Horario' }]}
        tabs={<SettingsTabs />}
        title="Horario"
      />

      <div className="flex flex-1 flex-col px-4 pb-8">
        {schedule.ok ? (
          <BusinessSchedule
            canUpdate={session?.permissions.includes('schedule:update') ?? false}
            exceptions={exceptions.ok ? exceptions.data : []}
            exceptionsError={exceptions.ok ? null : exceptions.error}
            ranges={schedule.data.ranges}
            settings={schedule.data.settings}
            users={users.ok ? users.data.users : []}
            usersError={users.ok ? null : users.error}
          />
        ) : (
          <ErrorAlert code={schedule.error} />
        )}
      </div>
    </>
  )
}
