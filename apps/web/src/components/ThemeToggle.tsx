import { useEffect, useState } from 'react'
import { Button } from '#/components/ui/button.tsx'

type ThemeMode = 'light' | 'dark' | 'auto'

const THEME_KEY = 'theme'

function getInitialMode(): ThemeMode {
  const stored = window.localStorage.getItem(THEME_KEY)

  if (stored === 'light' || stored === 'dark' || stored === 'auto') {
    return stored
  }

  return 'auto'
}

function applyThemeMode(mode: ThemeMode) {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const resolved = mode === 'auto' ? (prefersDark ? 'dark' : 'light') : mode
  const root = document.documentElement

  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
}

export default function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>('auto')

  useEffect(() => {
    const initialMode = getInitialMode()
    // oxlint-disable-next-line react/set-state-in-effect -- lee localStorage después de hidratar
    setMode(initialMode)
    applyThemeMode(initialMode)
  }, [])

  useEffect(() => {
    if (mode !== 'auto') {
      return
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyThemeMode('auto')

    media.addEventListener('change', onChange)

    return () => {
      media.removeEventListener('change', onChange)
    }
  }, [mode])

  function toggleMode() {
    const nextMode: ThemeMode = mode === 'light' ? 'dark' : mode === 'dark' ? 'auto' : 'light'

    setMode(nextMode)
    applyThemeMode(nextMode)
    window.localStorage.setItem(THEME_KEY, nextMode)
  }

  const label =
    mode === 'auto'
      ? 'Tema automático, según el sistema'
      : `Tema ${mode === 'dark' ? 'oscuro' : 'claro'}`

  return (
    <Button variant="outline" size="sm" onClick={toggleMode} aria-label={`${label}. Cambiar tema.`}>
      {mode === 'auto' ? 'Auto' : mode === 'dark' ? 'Oscuro' : 'Claro'}
    </Button>
  )
}
