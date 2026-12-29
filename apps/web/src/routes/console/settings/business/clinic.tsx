import { createFileRoute, redirect } from '@tanstack/react-router'
import ClinicSettingsForm from '#/components/console/ClinicSettingsForm.tsx'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import SettingsTabs from '#/components/console/SettingsTabs.tsx'
import { loadClinicSettings } from '#/lib/console.ts'

export const Route = createFileRoute('/console/settings/business/clinic')({
  beforeLoad: ({ context }) => {
    if (!context.session?.permissions.includes('clinic:update')) {
      throw redirect({ to: '/console/settings' })
    }
  },
  head: () => ({ meta: [{ title: 'Centro · Séptima Beauty Clinic' }] }),
  loader: () => loadClinicSettings(),
  component: ClinicSettingsPage,
})

function ClinicSettingsPage() {
  const result = Route.useLoaderData()

  return (
    <>
      <ConsoleHeader
        crumbs={[{ label: 'Ajustes', to: '/console/settings' }, { label: 'Centro' }]}
        tabs={<SettingsTabs />}
        title="Centro"
      />

      <div className="flex flex-1 flex-col px-4 pb-8">
        {result.ok ? (
          <ClinicSettingsForm settings={result.data} />
        ) : (
          <ErrorAlert code={result.error} />
        )}
      </div>
    </>
  )
}
