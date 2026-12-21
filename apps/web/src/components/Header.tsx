import { Link } from '@tanstack/react-router'
import type { SessionUser } from '@septima/shared'
import { Button } from '#/components/ui/button.tsx'
import ThemeToggle from './ThemeToggle'

/**
 * La cabecera no invita a iniciar sesión: quien entra al sitio es clientela.
 * Con sesión abierta aparece el acceso a la consola, sin sesión el enlace vive
 * discreto en el pie.
 */
export default function SiteHeader({ user }: { user: SessionUser | null }) {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur">
      <nav className="mx-auto flex w-full max-w-4xl items-center gap-6 px-6 py-3">
        <Link to="/" aria-label="Séptima Beauty Clinic, ir al inicio" className="flex items-center">
          <img
            src="/brand/logo-on-light.png"
            alt=""
            width={945}
            height={984}
            className="h-10 w-auto"
          />
        </Link>

        <div className="ml-auto hidden items-center gap-5 sm:flex">
          <Link
            to="/"
            hash="servicios"
            className="text-muted-foreground text-sm transition-colors hover:text-foreground"
          >
            Servicios
          </Link>
          <Link
            to="/"
            hash="resenas"
            className="text-muted-foreground text-sm transition-colors hover:text-foreground"
          >
            Reseñas
          </Link>
          <Link
            to="/"
            hash="contacto"
            className="text-muted-foreground text-sm transition-colors hover:text-foreground"
          >
            Contacto
          </Link>
        </div>

        <div className="ml-auto flex items-center gap-3 sm:ml-0">
          <ThemeToggle />

          {user ? (
            <Button size="sm" render={<Link to="/console" />}>
              Abrir consola
            </Button>
          ) : null}
        </div>
      </nav>
    </header>
  )
}
