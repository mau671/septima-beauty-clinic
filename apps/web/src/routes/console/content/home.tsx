import { createFileRoute, redirect } from '@tanstack/react-router'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import ContentTabs from '#/components/console/ContentTabs.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import HomeContentForm from '#/components/console/HomeContentForm.tsx'
import { loadHomeContent } from '#/lib/console.ts'

export const Route = createFileRoute('/console/content/home')({
  beforeLoad: ({ context }) => {
    if (!context.session?.permissions.includes('post:read')) {
      throw redirect({ to: '/console' })
    }
  },
  head: () => ({ meta: [{ title: 'Portada · Séptima Beauty Clinic' }] }),
  loader: () => loadHomeContent(),
  component: HomeContentPage,
})

function HomeContentPage() {
  const { session } = Route.useRouteContext()
  const result = Route.useLoaderData()

  return (
    <>
      <ConsoleHeader
        crumbs={[{ label: 'Contenido', to: '/console/content' }, { label: 'Portada' }]}
        tabs={<ContentTabs />}
        title="Portada"
      />

      <div className="flex flex-1 flex-col px-4 pb-8">
        {result.ok ? (
          <HomeContentForm
            canSave={session?.permissions.includes('post:update') ?? false}
            content={result.data}
          />
        ) : (
          <ErrorAlert code={result.error} />
        )}
      </div>
    </>
  )
}
