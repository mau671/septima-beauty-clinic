import { Link, createFileRoute, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import AppSidebar from '#/components/console/AppSidebar.tsx'
import { Badge } from '#/components/ui/badge.tsx'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '#/components/ui/breadcrumb.tsx'
import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '#/components/ui/card.tsx'
import { Separator } from '#/components/ui/separator.tsx'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '#/components/ui/sidebar.tsx'
import { signOut } from '#/lib/session'

export const Route = createFileRoute('/console/')({
  beforeLoad: ({ context }) => {
    if (!context.session) {
      throw redirect({ to: '/auth/signin' })
    }
  },
  head: () => ({ meta: [{ title: 'Consola · Séptima Beauty Clinic' }] }),
  component: ConsolePage,
})

const ROLE_LABELS: Record<string, string> = {
  owner: 'Propietaria',
  staff: 'Colaboradora',
  client: 'Clienta',
}

const MODULES = [
  { name: 'Agenda', detail: 'Citas del día, disponibilidad y confirmaciones.' },
  { name: 'Clientas', detail: 'Ficha de cada clienta con su historial.' },
  { name: 'Servicios', detail: 'Catálogo con duración, precio y publicación en el sitio.' },
  { name: 'Reseñas', detail: 'Moderación de lo que se publica en la landing.' },
] as const

/**
 * La consola es un armazón propio, el del bloque `sidebar-08`: barra lateral
 * fija, cabecera con el disparador y la miga de pan, y el contenido adentro.
 * Por eso vive fuera del layout `_site`, que trae la cabecera y el pie del
 * sitio público.
 */
function ConsolePage() {
  const router = useRouter()
  const navigate = useNavigate()
  const { session } = Route.useRouteContext()
  const user = session?.user

  async function handleSignOut() {
    await signOut()
    await router.invalidate()
    await navigate({ to: '/' })
  }

  if (!user) {
    return null
  }

  const roleLabel = ROLE_LABELS[user.role ?? ''] ?? 'Sin rol asignado'

  return (
    <SidebarProvider>
      <AppSidebar
        onSignOut={() => {
          void handleSignOut()
        }}
        user={user}
      />
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2">
          <div className="flex items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator className="mr-2 h-4" orientation="vertical" />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem className="hidden md:block">
                  <BreadcrumbLink render={<Link to="/" />}>Séptima Beauty Clinic</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden md:block" />
                <BreadcrumbItem>
                  <BreadcrumbPage>Consola</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-heading font-semibold text-2xl tracking-tight">
                Hola, {user.name}
              </h1>
              <p className="mt-1 text-muted-foreground text-sm">{user.email}</p>
            </div>
            <Badge variant="secondary">{roleLabel}</Badge>
          </div>

          <p className="max-w-xl text-muted-foreground text-sm">
            Este es el punto de partida del panel. Los módulos de abajo son los que siguen y se
            habilitan según el rol de la sesión, no por ruta: la API decide qué se puede hacer en
            cada uno.
          </p>

          <ul className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2">
            {MODULES.map((module) => (
              <li key={module.name}>
                <Card className="h-full">
                  <CardHeader>
                    <CardTitle className="text-base">{module.name}</CardTitle>
                    <CardDescription>{module.detail}</CardDescription>
                  </CardHeader>
                  <CardPanel>
                    <Badge variant="outline">Próximamente</Badge>
                  </CardPanel>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
