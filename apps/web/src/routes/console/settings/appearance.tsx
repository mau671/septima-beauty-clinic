import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import SettingsTabs from '#/components/console/SettingsTabs.tsx'
import { Label } from '#/components/ui/label.tsx'
import { Radio, RadioGroup } from '#/components/ui/radio-group.tsx'
import type { ThemeMode } from '#/lib/theme.ts'
import { applyThemeMode, readThemeMode, saveThemeMode } from '#/lib/theme.ts'

export const Route = createFileRoute('/console/settings/appearance')({
  head: () => ({ meta: [{ title: 'Apariencia · Séptima Beauty Clinic' }] }),
  component: AppearancePage,
})

const OPTIONS: ReadonlyArray<{
  value: ThemeMode
  title: string
  detail: string
  icon: LucideIcon
}> = [
  {
    value: 'light',
    title: 'Claro',
    detail: 'Fondo blanco y texto oscuro, igual de día que de noche.',
    icon: SunIcon,
  },
  {
    value: 'dark',
    title: 'Oscuro',
    detail: 'Fondo oscuro y texto claro, para trabajar sin encandilarse.',
    icon: MoonIcon,
  },
  {
    value: 'system',
    title: 'El del sistema',
    detail: 'Sigue lo que tenga configurado el equipo.',
    icon: MonitorIcon,
  },
]

/**
 * El tema del panel. Se elige acá y no en cada pantalla porque es uno solo, y
 * se guarda en este navegador: la cuenta no lleva preferencias.
 */
function AppearancePage() {
  const { mode, setMode } = useThemeMode()

  return (
    <>
      <ConsoleHeader
        crumbs={[
          { label: 'Séptima Beauty Clinic', to: '/' },
          { label: 'Consola', to: '/console' },
          { label: 'Configuración', to: '/console/settings' },
          { label: 'Apariencia' },
        ]}
        description="Cómo se ve el panel en este navegador."
        tabs={<SettingsTabs />}
        title="Apariencia"
      />

      <div className="flex flex-1 flex-col px-4 pb-8">
        <section className="flex flex-col gap-3 border-border border-t pt-6">
          <div className="flex flex-col gap-1">
            <h2 className="font-medium text-sm">Tema</h2>
            <p className="text-muted-foreground text-sm">
              Se guarda en este navegador y no en la cuenta, así cada equipo elige el suyo.
            </p>
          </div>

          <RadioGroup
            aria-label="Tema"
            className="max-w-md"
            onValueChange={(next) => {
              const chosen = OPTIONS.find((option) => option.value === next)

              if (chosen) {
                setMode(chosen.value)
              }
            }}
            value={mode}
          >
            {OPTIONS.map((option) => (
              <Label className="flex items-start gap-3 font-normal" key={option.value}>
                <Radio className="mt-0.5" value={option.value} />
                <span className="flex flex-col gap-0.5">
                  <span className="flex items-center gap-1.5 font-medium">
                    <option.icon aria-hidden="true" className="size-4" />
                    {option.title}
                  </span>
                  <span className="text-muted-foreground text-xs">{option.detail}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>
        </section>
      </div>
    </>
  )
}

/**
 * El modo elegido y el que está pintado. El tema guardado solo existe después
 * de hidratar, así que arranca en `system` y se corrige en el primer efecto;
 * mientras tanto manda el script del `head`, que ya pintó lo correcto.
 */
function useThemeMode() {
  const [mode, setModeState] = useState<ThemeMode>('system')

  useEffect(() => {
    const stored = readThemeMode()
    // oxlint-disable-next-line react/set-state-in-effect -- lee localStorage después de hidratar
    setModeState(stored)
    applyThemeMode(stored)
  }, [])

  // Con el tema del sistema, un cambio en el equipo se ve sin recargar.
  useEffect(() => {
    if (mode !== 'system') {
      return
    }

    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => applyThemeMode('system')

    query.addEventListener('change', apply)

    return () => query.removeEventListener('change', apply)
  }, [mode])

  function setMode(next: ThemeMode) {
    setModeState(next)
    saveThemeMode(next)
  }

  return { mode, setMode }
}
