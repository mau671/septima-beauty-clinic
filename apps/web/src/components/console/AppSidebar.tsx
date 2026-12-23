import { Link } from '@tanstack/react-router'
import type { SessionUser } from '@septima/shared'
import { CalendarDaysIcon, ScissorsIcon, StarIcon, UsersIcon } from 'lucide-react'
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
 * arriba, los módulos del panel en el medio, el camino de vuelta al sitio y la
 * cuenta al pie.
 */

const MODULES = [
  { title: 'Agenda', icon: CalendarDaysIcon },
  { title: 'Clientas', icon: UsersIcon },
  { title: 'Servicios', icon: ScissorsIcon },
  { title: 'Reseñas', icon: StarIcon },
]

export default function AppSidebar({
  user,
  onSignOut,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  user: SessionUser
  onSignOut: () => void
}) {
  return (
    <Sidebar variant="inset" {...props}>
      <SidebarHeader>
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
        <NavMain items={MODULES} label="Panel" />
        <NavSecondary className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser onSignOut={onSignOut} user={user} />
      </SidebarFooter>
    </Sidebar>
  )
}
