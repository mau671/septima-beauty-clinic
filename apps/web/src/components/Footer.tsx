import { Link } from '@tanstack/react-router'
import BrandLogo from '#/components/BrandLogo.tsx'
import { Icon } from '#/components/Icon.tsx'
import type { SessionUser } from '@septima/shared'
import { hoursSummary, useClinic } from '#/lib/clinic.ts'

const FOOTER_LINKS = [
  { label: 'Servicios y catálogo', to: '/catalogo', hash: undefined },
  { label: 'Promociones', to: '/', hash: 'promociones' },
  { label: 'Reseñas', to: '/', hash: 'resenas' },
  { label: 'Nosotros', to: '/', hash: 'nosotros' },
] as const

const CURRENT_YEAR = new Date().getFullYear()

const ACCESS_LINK = 'underline-offset-4 hover:text-foreground hover:underline'

/**
 * El acceso del equipo va acá a propósito: es para la propietaria y las
 * colaboradoras, no para quien llega a reservar. Con sesión abierta el mismo
 * enlace cambia de nombre y lleva a la consola en vez de pedir credenciales.
 */
export default function SiteFooter({ user }: { user: SessionUser | null }) {
  const clinic = useClinic()

  return (
    <footer className="relative bg-gradient-to-b from-transparent to-brand-beige/35 px-6 pt-20 pb-8 print:hidden dark:mt-10 dark:rounded-t-[3rem] dark:bg-none dark:bg-card dark:shadow-[0_-30px_80px_-50px] dark:shadow-brand-gold/40">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 mx-auto hidden h-px max-w-3xl bg-gradient-to-r from-transparent via-brand-gold/80 to-transparent dark:block"
      />
      <div className="mx-auto grid w-full max-w-6xl gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <BrandLogo className="h-28 w-auto" />
          <p className="mt-4 max-w-xs text-pretty text-muted-foreground text-sm">{clinic.about}</p>
        </div>

        <div>
          <h2 className="font-medium text-sm dark:text-brand-gold-light">Explorá</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {FOOTER_LINKS.map((link) => (
              <li key={link.label}>
                <Link
                  to={link.to}
                  hash={link.hash}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-medium text-sm dark:text-brand-gold-light">Visitanos</h2>
          <p className="mt-3 text-muted-foreground text-sm">
            {clinic.address}, {clinic.place}
          </p>
          <dl className="mt-3 space-y-1 text-muted-foreground text-sm">
            {hoursSummary(clinic.hours).map((row) => (
              <div key={row.days} className="flex gap-2">
                <dt>{row.days}:</dt>
                <dd>{row.time}</dd>
              </div>
            ))}
          </dl>
          <a
            href={clinic.instagram}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-muted-foreground text-sm hover:text-foreground"
          >
            <Icon name="instagram" className="size-4" />
            {clinic.instagramHandle}
          </a>
        </div>
      </div>

      <div className="mx-auto mt-12 flex w-full max-w-6xl flex-col items-center justify-between gap-3 pt-6 text-muted-foreground text-xs sm:flex-row">
        <p>&copy; {CURRENT_YEAR} Séptima Beauty Clinic</p>
        {user ? (
          <Link to="/console" className={ACCESS_LINK}>
            Abrir consola
          </Link>
        ) : (
          <Link to="/auth/signin" className={ACCESS_LINK}>
            Acceso del equipo
          </Link>
        )}
      </div>
    </footer>
  )
}
