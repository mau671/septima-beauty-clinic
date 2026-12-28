import { useLocation, useNavigate } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import { PaletteIcon, ShieldCheckIcon, StoreIcon, UsersIcon } from 'lucide-react'
import { Tabs, TabsList, TabsTab } from '#/components/ui/tabs.tsx'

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
  | '/console/settings/business/roles'
  | '/console/settings/business/users'

type SettingsPage = { title: string; icon: LucideIcon; to: SettingsPath }

type SettingsSection = { title: string; icon: LucideIcon; pages: ReadonlyArray<SettingsPage> }

const SECTIONS: ReadonlyArray<SettingsSection> = [
  {
    title: 'Negocio',
    icon: StoreIcon,
    pages: [
      { title: 'Usuarios', icon: UsersIcon, to: '/console/settings/business/users' },
      { title: 'Roles', icon: ShieldCheckIcon, to: '/console/settings/business/roles' },
    ],
  },
  {
    title: 'Apariencia',
    icon: PaletteIcon,
    pages: [{ title: 'Apariencia', icon: PaletteIcon, to: '/console/settings/appearance' }],
  },
]

// La sección se elige por su primera pantalla: es la que se abre al entrar.
const SECTION_TABS = SECTIONS.map((section) => ({
  title: section.title,
  icon: section.icon,
  to: section.pages[0].to,
}))

export default function SettingsTabs() {
  const pathname = useLocation({ select: (location) => location.pathname })
  const section = SECTIONS.find((candidate) => candidate.pages.some((page) => page.to === pathname))

  if (!section) {
    return null
  }

  return (
    <div className="flex flex-col gap-4">
      {SECTION_TABS.length > 1 ? (
        <TabLine
          items={SECTION_TABS}
          label="Secciones de los ajustes"
          value={section.pages[0].to}
        />
      ) : null}
      {section.pages.length > 1 ? (
        <TabLine items={section.pages} label="Pantallas de la sección" value={pathname} />
      ) : null}
    </div>
  )
}

function TabLine({
  items,
  label,
  value,
}: {
  items: ReadonlyArray<{ title: string; icon: LucideIcon; to: SettingsPath }>
  label: string
  value: string
}) {
  const navigate = useNavigate()

  return (
    <Tabs
      onValueChange={(next) => {
        const chosen = items.find((item) => item.to === next)

        if (chosen) {
          void navigate({ to: chosen.to })
        }
      }}
      value={value}
    >
      <div className="border-b">
        <TabsList aria-label={label} variant="underline">
          {items.map((item) => (
            <TabsTab key={item.to} value={item.to}>
              <item.icon aria-hidden="true" />
              {item.title}
            </TabsTab>
          ))}
        </TabsList>
      </div>
    </Tabs>
  )
}
