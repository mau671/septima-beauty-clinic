import { Link, useLocation } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '#/components/ui/sidebar.tsx'

type ConsolePath =
  | '/console'
  | '/console/appointments'
  | '/console/clients'
  | '/console/services'
  | '/console/supplies'
  | '/console/content'
  | '/console/payments'
  | '/console/reports'

/**
 * Las pantallas del panel. Salen del bloque `sidebar-08`, sin submenús: cada
 * fila es un enlace y marca dónde está parada la sesión. El rótulo del grupo es
 * opcional porque un solo grupo ya se lee como un bloque.
 */
export default function NavMain({
  label,
  items,
  onNavigate,
}: {
  label?: string
  items: ReadonlyArray<{ title: string; icon: LucideIcon; to: ConsolePath }>
  /** Se llama al seguir un enlace, para cerrar el panel de móvil. */
  onNavigate?: () => void
}) {
  const pathname = useLocation({ select: (location) => location.pathname })

  return (
    <SidebarGroup>
      {label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
      <SidebarMenu>
        {items.map((item) => (
          <SidebarMenuItem key={item.title}>
            <SidebarMenuButton
              isActive={
                pathname === item.to ||
                pathname === `${item.to}/` ||
                (item.to !== '/console' && pathname.startsWith(`${item.to}/`))
              }
              onClick={onNavigate}
              tooltip={item.title}
              render={<Link to={item.to} />}
            >
              <item.icon />
              <span>{item.title}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}
