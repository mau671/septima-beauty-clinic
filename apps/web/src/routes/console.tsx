import { Outlet, createFileRoute, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import AppSidebar from '#/components/console/AppSidebar.tsx'
import { SidebarInset, SidebarProvider } from '#/components/ui/sidebar.tsx'
import { AnchoredToastProvider, ToastProvider } from '#/components/ui/toast.tsx'
import { signOut } from '#/lib/session'

/**
 * El armazón de la consola, el del bloque `sidebar-08`: barra lateral fija y el
 * contenido adentro, con su propia cabecera. Por eso vive fuera del layout
 * `_site`, que trae la cabecera y el pie del sitio público.
 *
 * Los ajustes cuelgan de acá, en `/console/settings`, porque comparten esta
 * misma barra lateral y es desde ella, en el menú de la cuenta, que se llega a
 * ellos.
 *
 * Los avisos de guardado y borrado viven acá y no en cada pantalla: son el
 * mismo mecanismo en las tres y conviene que suenen en el mismo lugar.
 */
export const Route = createFileRoute('/console')({
  beforeLoad: ({ context }) => {
    if (!context.session) {
      throw redirect({ to: '/auth/signin' })
    }
  },
  component: ConsoleShell,
})

function ConsoleShell() {
  const router = useRouter()
  const navigate = useNavigate()
  const { session } = Route.useRouteContext()

  async function handleSignOut() {
    await signOut()
    await router.invalidate()
    await navigate({ to: '/' })
  }

  if (!session) {
    return null
  }

  return (
    <ToastProvider>
      <AnchoredToastProvider>
        <SidebarProvider>
          <AppSidebar
            onSignOut={() => {
              void handleSignOut()
            }}
            permissions={session.permissions}
            user={session.user}
          />
          <SidebarInset>
            {/* La barra de gestos se dibuja sobre la página, así que el
                contenido deja libre su alto en vez de terminar debajo. En
                móvil deja además el sitio del botón de navegación, que flota
                sobre el borde inferior. */}
            <div className="flex flex-1 flex-col pb-[env(safe-area-inset-bottom,0px)] max-[800px]:pb-[calc(--spacing(14)+env(safe-area-inset-bottom,0px))]">
              <Outlet />
            </div>
          </SidebarInset>
        </SidebarProvider>
      </AnchoredToastProvider>
    </ToastProvider>
  )
}
