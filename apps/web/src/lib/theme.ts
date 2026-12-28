export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

/** La clave donde el navegador recuerda el tema, la misma del `ThemeToggle`. */
const THEME_KEY = 'theme'

/**
 * El tema es una preferencia del navegador y no de la cuenta: se guarda en
 * `localStorage` y no viaja a la base. `system` no se escribe, se borra la
 * clave, así el equipo decide cuando no hay nada elegido.
 *
 * El script de `__root.tsx` repite estas dos reglas en el HTML para que la
 * página salga ya pintada del color que corresponde, así que un cambio acá va
 * también allá.
 */

export function readThemeMode(): ThemeMode {
  const stored = window.localStorage.getItem(THEME_KEY)

  return stored === 'light' || stored === 'dark' ? stored : 'system'
}

/** Lo que se está viendo: `system` se resuelve con la preferencia del equipo. */
export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }

  return mode
}

export function applyThemeMode(mode: ThemeMode): void {
  const root = document.documentElement
  const dark = resolveTheme(mode) === 'dark'

  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
}

export function saveThemeMode(mode: ThemeMode): void {
  if (mode === 'system') {
    window.localStorage.removeItem(THEME_KEY)
  } else {
    window.localStorage.setItem(THEME_KEY, mode)
  }

  applyThemeMode(mode)
}

/**
 * El mismo cálculo de arriba, en el `<head>` y sin depender de la hidratación.
 * Va como texto porque tiene que correr antes que el resto del bundle.
 */
export const THEME_SCRIPT = `try {
  var stored = localStorage.getItem('${THEME_KEY}')
  var dark = stored === 'dark' || (stored !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
} catch (error) {}`
