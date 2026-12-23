import { Outlet, createFileRoute } from '@tanstack/react-router'
import SiteFooter from '#/components/Footer.tsx'
import SiteHeader from '#/components/Header.tsx'
import { loadClinic } from '#/lib/session.ts'

// Layout sin segmento de URL: auth queda fuera de la cabecera y el pie, y la
// consola trae su propio armazón.
export const Route = createFileRoute('/_site')({
  loader: () => loadClinic(),
  staleTime: 5 * 60_000,
  component: SiteLayout,
})

function SiteLayout() {
  const { session } = Route.useRouteContext()

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter user={session?.user ?? null} />
    </div>
  )
}
