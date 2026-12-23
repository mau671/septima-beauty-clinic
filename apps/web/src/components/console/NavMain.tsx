import type { LucideIcon } from 'lucide-react'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '#/components/ui/sidebar.tsx'

/**
 * Las secciones del panel. Salen del bloque `sidebar-08`, sin submenús: los
 * módulos todavía no tienen rutas propias, así que cada botón queda inerte y
 * el estado activo se marca cuando exista la página.
 */
export default function NavMain({
  label,
  items,
}: {
  label: string
  items: Array<{
    title: string
    icon: LucideIcon
    isActive?: boolean
  }>
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => (
          <SidebarMenuItem key={item.title}>
            <SidebarMenuButton isActive={item.isActive} tooltip={item.title}>
              <item.icon />
              <span>{item.title}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}
