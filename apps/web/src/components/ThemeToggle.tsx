import { useEffect, useState } from 'react'
import { Icon } from '#/components/Icon.tsx'
import { Button } from '#/components/ui/button.tsx'
import type { ResolvedTheme } from '#/lib/theme.ts'
import { applyThemeMode, readThemeMode, resolveTheme, saveThemeMode } from '#/lib/theme.ts'

export default function ThemeToggle({ size = 'icon-sm' }: { size?: 'icon-sm' | 'icon' }) {
  const [mode, setMode] = useState<ResolvedTheme>('light')

  useEffect(() => {
    const initial = resolveTheme(readThemeMode())
    // oxlint-disable-next-line react/set-state-in-effect -- lee localStorage después de hidratar
    setMode(initial)
    applyThemeMode(initial)
  }, [])

  function toggleMode() {
    const nextMode: ResolvedTheme = mode === 'dark' ? 'light' : 'dark'

    setMode(nextMode)
    saveThemeMode(nextMode)
  }

  const label = mode === 'dark' ? 'Tema oscuro. Cambiar a claro.' : 'Tema claro. Cambiar a oscuro.'

  return (
    <Button variant="ghost" size={size} onClick={toggleMode} aria-label={label}>
      <Icon name={mode === 'dark' ? 'moon' : 'sun'} />
    </Button>
  )
}
