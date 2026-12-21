import { Link } from '@tanstack/react-router'

const CURRENT_YEAR = new Date().getFullYear()

/**
 * El acceso del equipo va acá a propósito: es para la propietaria y las
 * colaboradoras, no para quien llega a reservar.
 */
export default function SiteFooter() {
  return (
    <footer className="border-t border-border px-4 py-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-2 text-center text-xs text-muted-foreground sm:flex-row sm:justify-between sm:text-left">
        <p>&copy; {CURRENT_YEAR} Séptima Beauty Clinic</p>
        <Link
          to="/auth/signin"
          className="underline-offset-4 hover:text-foreground hover:underline"
        >
          Acceso del equipo
        </Link>
      </div>
    </footer>
  )
}
