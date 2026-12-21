import { Link } from '@tanstack/react-router'

const CURRENT_YEAR = new Date().getFullYear()

/**
 * El acceso del equipo va acá a propósito: es para la propietaria y las
 * colaboradoras, no para quien llega a reservar.
 */
export default function SiteFooter() {
  return (
    <footer className="border-t border-border px-4 py-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-center gap-3">
          <img
            src="/brand/logo-oficial.webp"
            alt=""
            width={945}
            height={984}
            className="h-9 w-auto"
          />
          <p className="text-muted-foreground text-xs">
            &copy; {CURRENT_YEAR} Séptima Beauty Clinic
          </p>
        </div>
        <Link
          to="/auth/signin"
          className="text-muted-foreground text-xs underline-offset-4 hover:text-foreground hover:underline"
        >
          Acceso del equipo
        </Link>
      </div>
    </footer>
  )
}
