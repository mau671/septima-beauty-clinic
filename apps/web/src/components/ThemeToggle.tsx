import { useEffect, useState } from 'react'
import { Icon } from '#/components/Icon.tsx'
import { Button } from '#/components/ui/button.tsx'

type ThemeMode = 'light' | 'dark'

const THEME_KEY = 'theme'

function getInitialMode(): ThemeMode {
  const stored = window.localStorage.getItem(THEME_KEY)

  if (stored === 'light' || stored === 'dark') {
    return stored
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyThemeMode(mode: ThemeMode) {
  const root = document.documentElement

  root.classList.toggle('dark', mode === 'dark')
  root.style.colorScheme = mode
}

export default function ThemeToggle({ size = 'icon-sm' }: { size?: 'icon-sm' | 'icon' }) {
  const [mode, setMode] = useState<ThemeMode>('light')

  useEffect(() => {
    const initialMode = getInitialMode()
    // oxlint-disable-next-line react/set-state-in-effect -- lee localStorage después de hidratar
    setMode(initialMode)
    applyThemeMode(initialMode)
  }, [])

  function toggleMode() {
    const nextMode: ThemeMode = mode === 'dark' ? 'light' : 'dark'

    setMode(nextMode)
    applyThemeMode(nextMode)
    window.localStorage.setItem(THEME_KEY, nextMode)
  }

  const label = mode === 'dark' ? 'Tema oscuro. Cambiar a claro.' : 'Tema claro. Cambiar a oscuro.'

  return (
    <Button variant="ghost" size={size} onClick={toggleMode} aria-label={label}>
      <Icon name={mode === 'dark' ? 'moon' : 'sun'} />
    </Button>
  )
}
