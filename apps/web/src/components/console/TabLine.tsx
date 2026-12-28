import { useNavigate } from '@tanstack/react-router'
import type { LinkProps } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import { Tabs, TabsList, TabsTab } from '#/components/ui/tabs.tsx'

/** Una línea de pestañas donde cada una es una pantalla con su propia dirección. */
export default function TabLine({
  items,
  label,
  value,
}: {
  items: ReadonlyArray<{ title: string; icon: LucideIcon; to: NonNullable<LinkProps['to']> }>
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
