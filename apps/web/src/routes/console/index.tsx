import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowRightIcon } from 'lucide-react'
import { SERVICE_ADMIN_PERMISSIONS } from '@septima/shared'
import AccountAvatar from '#/components/console/AccountAvatar.tsx'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import { Badge } from '#/components/ui/badge.tsx'
import { roleLabel, roleNames } from '#/lib/console-copy.ts'
import { loadOverview } from '#/lib/console.ts'

export const Route = createFileRoute('/console/')({
  head: () => ({ meta: [{ title: 'Consola · Séptima Beauty Clinic' }] }),
  loader: async () => ({ overview: await loadOverview() }),
  component: ConsoleHomePage,
})

/**
 * La portada del panel. Lleva a las pantallas que existen y muestra la cuenta
 * de la sesión con lo que su rol deja hacer. No anuncia módulos que todavía no
 * tienen pantalla: una promesa que no se puede abrir no orienta a nadie.
 */
function ConsoleHomePage() {
  const { session } = Route.useRouteContext()
  const { overview } = Route.useLoaderData()

  if (!session) {
    return null
  }

  const { user, permissions } = session
  const canReadClients = permissions.includes('client:read')
  const canListUsers = permissions.includes('user:list')
  const canReadRoles = permissions.includes('role:read')
  const roles = overview.roles ?? []
  const userRoles = roleNames(user.role)

  const canManageServices = SERVICE_ADMIN_PERMISSIONS.some((permission) =>
    permissions.includes(permission),
  )
  const screens = [
    canManageServices
      ? {
          title: 'Servicios',
          detail: 'El catálogo de tratamientos, precios y personal habilitado.',
          count: null,
          noun: 'servicios',
          to: '/console/services' as const,
        }
      : null,
    canReadClients
      ? {
          title: 'Clientas',
          detail: 'Las fichas con sus datos de contacto y su consentimiento.',
          count: overview.clients,
          noun: overview.clients === 1 ? 'clienta' : 'clientas',
          to: '/console/clients' as const,
        }
      : null,
    permissions.includes('supply:read')
      ? {
          title: 'Insumos',
          detail: overview.lowSupplies
            ? `Hay ${overview.lowSupplies} en el stock mínimo o por debajo.`
            : 'Las existencias del centro, sus entradas y sus ajustes.',
          count: overview.supplies,
          noun: overview.supplies === 1 ? 'insumo' : 'insumos',
          to: '/console/supplies' as const,
        }
      : null,
    permissions.includes('post:read')
      ? {
          title: 'Contenido',
          detail: 'Las noticias y las preguntas frecuentes del sitio.',
          count: overview.posts,
          noun: overview.posts === 1 ? 'publicación' : 'publicaciones',
          to: '/console/content' as const,
        }
      : null,
    permissions.includes('report:read')
      ? {
          title: 'Reportes',
          detail: 'Las clientas y los insumos de un período, para ver o descargar.',
          count: null,
          noun: 'reportes',
          to: '/console/reports' as const,
        }
      : null,
    canListUsers
      ? {
          title: 'Usuarios',
          detail: 'Quién entra al panel y con qué rol.',
          count: overview.users,
          noun: overview.users === 1 ? 'cuenta' : 'cuentas',
          to: '/console/settings/business/users' as const,
        }
      : null,
    canReadRoles
      ? {
          title: 'Roles',
          detail: 'Qué puede hacer cada rol del sistema.',
          count: overview.roles?.length ?? null,
          noun: overview.roles?.length === 1 ? 'rol' : 'roles',
          to: '/console/settings/business/roles' as const,
        }
      : null,
  ].filter((screen) => screen !== null)

  return (
    <>
      <ConsoleHeader
        crumbs={[{ label: 'Séptima Beauty Clinic', to: '/' }, { label: 'Consola' }]}
        description="El panel del centro de estética."
        title="Consola"
      />

      <div className="grid flex-1 gap-10 px-4 pb-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-16">
        <section className="flex flex-col gap-3">
          <h2 className="font-medium text-sm">Pantallas</h2>
          {screens.length > 0 ? (
            <ul className="flex list-none flex-col p-0">
              {screens.map((screen) => (
                <li key={screen.title}>
                  <Link
                    className="group flex items-center gap-4 border-border border-t py-4 transition-colors hover:bg-accent/40"
                    to={screen.to}
                  >
                    <span className="grid flex-1 gap-0.5">
                      <span className="font-medium">{screen.title}</span>
                      <span className="text-muted-foreground text-sm">{screen.detail}</span>
                    </span>
                    <span className="text-muted-foreground text-sm tabular-nums">
                      {screen.count === null ? '—' : `${screen.count} ${screen.noun}`}
                    </span>
                    <ArrowRightIcon
                      aria-hidden="true"
                      className="size-4 text-muted-foreground transition-[translate] group-hover:translate-x-0.5"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="border-border border-t py-4 text-muted-foreground text-sm">
              Tu rol todavía no abre ninguna pantalla de administración. Pídele a la propietaria que
              sume permisos a tu rol desde Roles.
            </p>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-medium text-sm">Tu cuenta</h2>
          <div className="flex items-center gap-3 border-border border-t pt-4">
            <AccountAvatar name={user.name} size={44} />
            <div className="grid gap-0.5">
              <span className="font-medium leading-tight">{user.name}</span>
              <span className="text-muted-foreground text-sm">{user.email}</span>
            </div>
          </div>
          <div className="grid gap-1.5">
            <span className="text-muted-foreground text-sm">Rol</span>
            <div className="flex flex-wrap items-center gap-1">
              {userRoles.length > 0 ? (
                userRoles.map((name) => (
                  <Badge key={name} variant="outline">
                    {roleLabel(roles, name)}
                  </Badge>
                ))
              ) : (
                <span className="text-sm">Sin rol asignado</span>
              )}
            </div>
          </div>
        </section>
      </div>

      <p className="px-4 pb-8 text-muted-foreground text-sm">
        Las pantallas disponibles dependen de los permisos de tu cuenta.
      </p>
    </>
  )
}
