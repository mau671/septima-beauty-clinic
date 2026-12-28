import type { SessionUser } from '@septima/shared'
import { Link } from '@tanstack/react-router'
import { ChevronsUpDownIcon, LogOutIcon, SettingsIcon } from 'lucide-react'
import AccountAvatar from '#/components/console/AccountAvatar.tsx'
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuLinkItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from '#/components/ui/menu.tsx'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '#/components/ui/sidebar.tsx'

/**
 * La cuenta de la sesión, en el pie de la barra lateral como en el bloque
 * `sidebar-08`. El avatar sale del nombre y no de la base: la API no devuelve
 * foto, y así la misma cuenta se reconoce igual en la tabla de usuarios.
 *
 * El menú es la puerta de los ajustes: no tienen lugar en la lista de módulos
 * porque no son una pantalla más del día a día, sino la configuración de la
 * cuenta y del negocio. La entrada no pide permisos: el tema es de cualquiera,
 * y las pantallas que sí los piden los revisa la API.
 */
export default function NavUser({ user, onSignOut }: { user: SessionUser; onSignOut: () => void }) {
  const { isMobile } = useSidebar()

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Menu>
          <MenuTrigger
            render={
              <SidebarMenuButton
                className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
                size="lg"
              />
            }
          >
            <AccountAvatar name={user.name} size={32} />
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{user.name}</span>
              <span className="truncate text-xs">{user.email}</span>
            </div>
            <ChevronsUpDownIcon className="ml-auto size-4" />
          </MenuTrigger>
          <MenuPopup
            align="end"
            className="min-w-56 rounded-lg"
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={4}
          >
            <MenuGroup>
              <MenuGroupLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  <AccountAvatar name={user.name} size={32} />
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{user.name}</span>
                    <span className="truncate text-xs">{user.email}</span>
                  </div>
                </div>
              </MenuGroupLabel>
            </MenuGroup>
            <MenuLinkItem render={<Link to="/console/settings" />}>
              <SettingsIcon />
              Configuración
            </MenuLinkItem>
            <MenuSeparator />
            <MenuItem onClick={onSignOut} variant="destructive">
              <LogOutIcon />
              Cerrar sesión
            </MenuItem>
          </MenuPopup>
        </Menu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
