import { Link } from '@tanstack/react-router'
import type { SessionUser } from '@septima/shared'
import { LayoutPanelLeftIcon, ShieldCheckIcon, UsersIcon } from 'lucide-react'
import BrandLogo from '#/components/BrandLogo.tsx'
import NavMain from '#/components/console/NavMain.tsx'
import NavSecondary from '#/components/console/NavSecondary.tsx'
import NavUser from '#/components/console/NavUser.tsx'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '#/components/ui/sidebar.tsx'

/**
 * La barra lateral de la consola, tomada del bloque `sidebar-08`: la marca
 * arriba, las pantallas del panel en el medio, el camino de vuelta al sitio y
 * la cuenta al pie.
 *
 * Solo se dibuja lo que existe y lo que el rol de la sesión puede abrir. Un
 * módulo que todavía no tiene pantalla no va acá: una fila que no lleva a
 * ninguna parte se lee como un error.
 */

const MODULES = [
  { title: 'Consola', icon: LayoutPanelLeftIcon, to: '/console', permission: null },
  { title: 'Usuarios', icon: UsersIcon, to: '/console/users', permission: 'user:list' },
  { title: 'Roles', icon: ShieldCheckIcon, to: '/console/roles', permission: 'role:read' },
] as const

export default function AppSidebar({
  user,
  permissions,
  onSignOut,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  user: SessionUser
  permissions: Array<string>
  onSignOut: () => void
}) {
  const items = MODULES.filter(
    (module) => module.permission === null || permissions.includes(module.permission),
  )

  return (
    <Sidebar variant="inset" {...props}>
      {/* En móvil la barra entra como un panel de pantalla completa, así que
          sus extremos dejan libre el alto de la barra de estado y la de gestos. */}
      <SidebarHeader className="pt-[calc(--spacing(2)+env(safe-area-inset-top,0px))]">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" tooltip="Ir al sitio" render={<Link to="/" />}>
              <BrandLogo className="size-8 shrink-0 object-contain" />
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">Séptima</span>
                <span className="truncate text-xs">Beauty Clinic</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={items} />
        <NavSecondary className="mt-auto" />
      </SidebarContent>
      <SidebarFooter className="pb-[calc(--spacing(2)+env(safe-area-inset-bottom,0px))]">
        <NavUser onSignOut={onSignOut} user={user} />
      </SidebarFooter>
    </Sidebar>
  )
}
