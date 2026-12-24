import { Link } from '@tanstack/react-router'
import { ArrowLeftIcon } from 'lucide-react'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '#/components/ui/sidebar.tsx'

/**
 * El pie de la barra lateral del bloque `sidebar-08`: el camino de vuelta al
 * sitio público, que es lo único que la consola puede ofrecer hoy al margen
 * de sus módulos.
 */
export default function NavSecondary({
  onNavigate,
  ...props
}: React.ComponentProps<typeof SidebarGroup> & {
  /** Se llama al seguir el enlace, para cerrar el panel de móvil. */
  onNavigate?: () => void
}) {
  return (
    <SidebarGroup {...props}>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onNavigate} size="sm" render={<Link to="/" />}>
              <ArrowLeftIcon />
              <span>Volver al sitio</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
