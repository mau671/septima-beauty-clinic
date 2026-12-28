import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import PageScrollbar from '#/components/PageScrollbar.tsx'
import { THEME_SCRIPT } from '#/lib/theme.ts'
import { getSession } from '../lib/session'

import appCss from '../styles.css?url'
import geistSansLatin from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url'
import geistSerifLatin from '@fontsource/geist-serif/files/geist-serif-latin-400-normal.woff2?url'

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
        // `viewport-fit=cover` deja que la página pinte también detrás de la
        // barra de estado y la de gestos. A cambio, cada superficie que llega
        // al borde lleva el relleno de `env(safe-area-inset-*)`.
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      {
        title: 'Séptima Beauty Clinic',
      },
      {
        name: 'description',
        content:
          'Centro de estética con atención personalizada. Catálogo de servicios y reserva de citas.',
      },
      {
        name: 'theme-color',
        content: '#ffffff',
      },
    ],
    links: [
      {
        // El cuerpo de texto usa solo el subconjunto latino, así que se pide
        // junto con el HTML y no cuando el CSS ya se parseó.
        rel: 'preload',
        href: geistSansLatin,
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      },
      {
        // El titular del hero es el elemento más grande de la landing y va en
        // Geist Serif, así que también se pide con el HTML.
        rel: 'preload',
        href: geistSerifLatin,
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'stylesheet',
        href: appCss,
      },
      {
        rel: 'icon',
        type: 'image/png',
        href: '/favicon.png',
      },
      {
        rel: 'apple-touch-icon',
        href: '/apple-touch-icon.png',
      },
    ],
    // El tema elegido se aplica antes de que se pinte nada, así una página
    // oscura no aparece blanca por un instante al cargar.
    scripts: [{ children: THEME_SCRIPT }],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // `data-overlayscrollbars-initialize` es lo que apaga la barra nativa antes
    // de que OverlayScrollbars monte la suya, así no hay parpadeo ni corrimiento.
    <html data-overlayscrollbars-initialize lang="es" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="bg-background text-foreground antialiased" data-overlayscrollbars-initialize>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function RootLayout() {
  return (
    <>
      <Outlet />
      <PageScrollbar />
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
    </>
  )
}
