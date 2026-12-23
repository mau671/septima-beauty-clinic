import { Outlet, createFileRoute } from '@tanstack/react-router'
import SiteFooter from '#/components/Footer.tsx'
import SiteHeader from '#/components/Header.tsx'
import { loadLanding } from '#/lib/session'

/**
 * La cabecera y el pie son del sitio público, no del documento: las rutas de
 * auth viven fuera de este layout y se muestran solas.
 *
 * El catálogo y las reseñas se cargan acá porque la cabecera los muestra en sus
 * menús; las páginas del sitio los leen de este mismo loader en vez de pedirlos
 * otra vez.
 */
export const Route = createFileRoute('/_site')({
  loader: () => loadLanding(),
  component: SiteLayout,
})

function SiteLayout() {
  const { session } = Route.useRouteContext()
  const { services, reviews } = Route.useLoaderData()

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader reviews={reviews} services={services} />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter user={session?.user ?? null} />
    </div>
  )
}
