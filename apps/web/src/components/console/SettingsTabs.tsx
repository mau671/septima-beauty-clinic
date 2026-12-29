import { getRouteApi, useLocation } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import {
  Building2Icon,
  CalendarClockIcon,
  PaletteIcon,
  ShieldCheckIcon,
  StoreIcon,
  UsersIcon,
} from 'lucide-react'
import TabLine from '#/components/console/TabLine.tsx'

/**
 * Las tabs de los ajustes, en el diseño de `coss/p-tabs-7`: la lista subrayada,
 * con el ícono adelante y la raya abajo. Cada tab es una pantalla, no un panel:
 * el valor sale de la ruta y cambiarlo navega, así el botón de atrás y un
 * enlace compartido hacen lo mismo.
 *
 * Las pantallas se agrupan por sección y cada nivel es una línea de tabs, así
 * que una pantalla con subsecciones muestra dos. Una línea de una sola opción
 * no se dibuja: un tab que repite el nombre de al lado no orienta a nadie.
 */

type SettingsPath =
  | '/console/settings/appearance'
  | '/console/settings/business/clinic'
  | '/console/settings/business/roles'
  | '/console/settings/business/schedule'
  | '/console/settings/business/users'

type SettingsPage = { title: string; icon: LucideIcon; to: SettingsPath; permission?: string }

type SettingsSection = { title: string; icon: LucideIcon; pages: ReadonlyArray<SettingsPage> }

const SECTIONS: ReadonlyArray<SettingsSection> = [
  {
    title: 'Negocio',
    icon: StoreIcon,
    pages: [
      {
        title: 'Centro',
        icon: Building2Icon,
        to: '/console/settings/business/clinic',
        permission: 'clinic:update',
      },
      {
        title: 'Horario',
        icon: CalendarClockIcon,
        to: '/console/settings/business/schedule',
        permission: 'schedule:read',
      },
      {
        title: 'Usuarios',
        icon: UsersIcon,
        to: '/console/settings/business/users',
        permission: 'user:list',
      },
      {
        title: 'Roles',
        icon: ShieldCheckIcon,
        to: '/console/settings/business/roles',
        permission: 'role:read',
      },
    ],
  },
  {
    title: 'Apariencia',
    icon: PaletteIcon,
    pages: [{ title: 'Apariencia', icon: PaletteIcon, to: '/console/settings/appearance' }],
  },
]

const consoleRoute = getRouteApi('/console')

export default function SettingsTabs() {
  const pathname = useLocation({ select: (location) => location.pathname })
  const { session } = consoleRoute.useRouteContext()
  const sections = SECTIONS.map((section) => ({
    ...section,
    pages: section.pages.filter(
      ({ permission }) => !permission || session?.permissions.includes(permission),
    ),
  }))
  const section = sections.find((candidate) => candidate.pages.some((page) => page.to === pathname))
  // La sección se elige por su primera pantalla: es la que se abre al entrar.
  const sectionTabs = sections.flatMap(({ title, icon, pages: [first] }) =>
    first ? [{ title, icon, to: first.to }] : [],
  )

  if (!section) {
    return null
  }

  return (
    <div className="flex flex-col gap-4">
      {sectionTabs.length > 1 ? (
        <TabLine items={sectionTabs} label="Secciones de los ajustes" value={section.pages[0].to} />
      ) : null}
      {section.pages.length > 1 ? (
        <TabLine items={section.pages} label="Pantallas de la sección" value={pathname} />
      ) : null}
    </div>
  )
}
