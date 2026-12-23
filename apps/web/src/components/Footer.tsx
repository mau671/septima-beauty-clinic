import { Link } from '@tanstack/react-router'
import type { SessionUser } from '@septima/shared'
import BrandLogo from '#/components/BrandLogo.tsx'
import ThemeToggle from '#/components/ThemeToggle.tsx'

const CURRENT_YEAR = new Date().getFullYear()

const LINK_CLASS =
  'text-muted-foreground text-xs underline-offset-4 hover:text-foreground hover:underline'

/**
 * El acceso del equipo va acá a propósito: es para la propietaria y las
 * colaboradoras, no para quien llega a reservar. Con sesión abierta el mismo
 * enlace cambia de nombre y lleva a la consola en vez de pedir credenciales.
 */
export default function SiteFooter({ user }: { user: SessionUser | null }) {
  return (
    <footer className="border-t border-border px-6 py-10">
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-center gap-3">
          <BrandLogo className="h-9 w-auto" />
          <p className="text-muted-foreground text-xs">
            &copy; {CURRENT_YEAR} Séptima Beauty Clinic
          </p>
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <Link to="/console" className={LINK_CLASS}>
              Abrir consola
            </Link>
          ) : (
            <Link to="/auth/signin" className={LINK_CLASS}>
              Acceso del equipo
            </Link>
          )}
          <ThemeToggle />
        </div>
      </div>
    </footer>
  )
}
