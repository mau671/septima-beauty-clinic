import { createFileRoute, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import { Badge } from '#/components/ui/badge.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '#/components/ui/card.tsx'
import { signOut } from '#/lib/session'

export const Route = createFileRoute('/_site/console/')({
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
    <div className="mx-auto w-full max-w-4xl px-6 py-14">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading font-semibold text-2xl tracking-tight">Hola, {user.name}</h1>
          <p className="mt-1 text-muted-foreground text-sm">{user.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{roleLabel}</Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void handleSignOut()
            }}
          >
            Cerrar sesión
          </Button>
        </div>
      </div>

      <p className="mt-8 max-w-xl text-muted-foreground text-sm">
        Este es el punto de partida del panel. Los módulos de abajo son los que siguen y se
        habilitan según el rol de la sesión, no por ruta: la API decide qué se puede hacer en cada
        uno.
      </p>

      <ul className="mt-8 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2">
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
  )
}
