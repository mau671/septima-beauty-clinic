import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import SiteFooter from '../components/Footer'
import SiteHeader from '../components/Header'
import { getSession } from '../lib/session'

import appCss from '../styles.css?url'

/**
 * La sesión se resuelve en el servidor en cada navegación, así la cabecera ya
 * viene con el estado correcto y no hay parpadeo de "iniciar sesión".
 */
export const Route = createRootRoute({
  beforeLoad: async () => ({ session: await getSession() }),
  head: () => ({
    meta: [
      {
        charSet: 'utf8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Séptima Beauty Clinic',
      },
      {
        name: 'description',
        content:
          'Centro de estética con atención personalizada. Catálogo de servicios y reserva de citas.',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="bg-background text-foreground antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function RootLayout() {
  const { session } = Route.useRouteContext()

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader user={session?.user ?? null} />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
      <TanStackDevtools
        config={{
          position: 'bottom-right',
        }}
        plugins={[
          {
            name: 'Tanstack Router',
            render: <TanStackRouterDevtoolsPanel />,
          },
        ]}
      />
    </div>
  )
}
