import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { SERVICE_ADMIN_PERMISSIONS } from '@septima/shared'
import type { SessionUser } from '@septima/shared'
import {
  CalendarDaysIcon,
  ChartColumnIcon,
  ContactIcon,
  ClipboardListIcon,
  LayoutPanelLeftIcon,
  MenuIcon,
  NewspaperIcon,
  PackageIcon,
  WalletIcon,
} from 'lucide-react'
import BrandLogo from '#/components/BrandLogo.tsx'
import NavMain from '#/components/console/NavMain.tsx'
import NavSecondary from '#/components/console/NavSecondary.tsx'
import NavUser from '#/components/console/NavUser.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Drawer,
  DrawerDescription,
  DrawerHeader,
  DrawerPopup,
  DrawerTitle,
  DrawerTrigger,
} from '#/components/ui/drawer.tsx'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '#/components/ui/sidebar.tsx'
import { useIsMobile } from '#/hooks/use-media-query.ts'

/**
 * La navegación de la consola, tomada del bloque `sidebar-08`: la marca arriba,
 * las pantallas del panel en el medio, el camino de vuelta al sitio y la cuenta
 * al pie.
 *
 * En escritorio es la barra lateral de siempre. En móvil no hay barra: abajo
 * queda un botón que abre el mismo contenido como un panel que sube desde el
 * borde, en vez del panel lateral de pantalla completa que traía el bloque.
 *
 * Solo se dibuja lo que existe y lo que el rol de la sesión puede abrir. Un
 * módulo que todavía no tiene pantalla no va acá: una fila que no lleva a
 * ninguna parte se lee como un error. Usuarios y roles tampoco: viven en los
 * ajustes, que se abren desde la cuenta al pie.
 */

const MODULES = [
  { title: 'Consola', icon: LayoutPanelLeftIcon, to: '/console', permission: null },
  {
    title: 'Agenda',
    icon: CalendarDaysIcon,
    to: '/console/appointments',
    permission: 'appointment:read',
  },
  { title: 'Servicios', icon: ClipboardListIcon, to: '/console/services', permission: null },
  { title: 'Clientas', icon: ContactIcon, to: '/console/clients', permission: 'client:read' },
  { title: 'Insumos', icon: PackageIcon, to: '/console/supplies', permission: 'supply:read' },
  { title: 'Contenido', icon: NewspaperIcon, to: '/console/content', permission: 'post:read' },
  { title: 'Cobros', icon: WalletIcon, to: '/console/payments', permission: 'payment:read' },
  { title: 'Reportes', icon: ChartColumnIcon, to: '/console/reports', permission: 'report:read' },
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
  const [navOpen, setNavOpen] = useState(false)
  const isMobile = useIsMobile()

  const items = MODULES.filter((module) =>
    module.to === '/console/services'
      ? SERVICE_ADMIN_PERMISSIONS.some((permission) => permissions.includes(permission))
      : module.permission === null || permissions.includes(module.permission),
  )

  const closeNav = () => {
    setNavOpen(false)
  }

  const sections = (
    <>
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
        <NavMain items={items} onNavigate={closeNav} />
        <NavSecondary className="mt-auto" onNavigate={closeNav} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser onSignOut={onSignOut} user={user} />
      </SidebarFooter>
    </>
  )

  return (
    <>
      {/* La barra lateral que trae el bloque se monta solo en escritorio: en
          móvil el mismo contenido va en el panel de abajo, y así el panel
          lateral de pantalla completa no llega a existir. */}
      {isMobile ? null : (
        <Sidebar variant="inset" {...props}>
          {sections}
        </Sidebar>
      )}

      {/* El disparador se dibuja siempre y lo esconde el ancho de la pantalla,
          no el JavaScript: así el botón ya viene en el HTML y no aparece de
          golpe cuando hidrata. Flota sobre el contenido y se aparta de la barra
          de gestos. */}
      <Drawer onOpenChange={setNavOpen} open={navOpen} position="bottom">
        <DrawerTrigger
          render={
            <Button
              className="fixed bottom-[calc(--spacing(4)+env(safe-area-inset-bottom,0px))] left-1/2 z-40 hidden -translate-x-1/2 rounded-full pe-5 ps-4 shadow-lg max-[800px]:inline-flex"
              size="lg"
              variant="outline"
            />
          }
        >
          <MenuIcon />
          Navegación
        </DrawerTrigger>
        <DrawerPopup className="h-auto" position="bottom" showBar>
          <DrawerHeader className="sr-only">
            <DrawerTitle>Navegación</DrawerTitle>
            <DrawerDescription>Las pantallas de la consola y tu cuenta.</DrawerDescription>
          </DrawerHeader>
          {sections}
        </DrawerPopup>
      </Drawer>
    </>
  )
}
