import { Link } from '@tanstack/react-router'
import type { SessionUser } from '@septima/shared'
import BrandWordmark from '#/components/BrandWordmark.tsx'
import { pillClass } from '#/components/home/PillLink.tsx'
import { Icon } from '#/components/Icon.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Menu, MenuLinkItem, MenuPopup, MenuSeparator, MenuTrigger } from '#/components/ui/menu.tsx'
import { bookingUrl, isExternal, useClinic } from '#/lib/clinic.ts'
import ThemeToggle from './ThemeToggle'

const SECTIONS = [
  { hash: 'promociones', label: 'Promociones' },
  { hash: 'resenas', label: 'Reseñas' },
  { hash: 'nosotros', label: 'Nosotros' },
  { hash: 'visitanos', label: 'Visitanos' },
] as const

const linkClass =
  'whitespace-nowrap rounded-full px-3.5 py-2 text-muted-foreground text-sm transition-colors duration-300 hover:bg-brand-beige/55 hover:text-foreground dark:hover:bg-accent'

/**
 * La cabecera no invita a iniciar sesión: quien entra al sitio es clientela.
 * Con sesión abierta aparece el acceso a la consola, sin sesión el enlace vive
 * discreto en el pie.
 */
export default function SiteHeader({ user }: { user: SessionUser | null }) {
  const clinic = useClinic()

  return (
    <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-sm print:hidden">
      <nav className="mx-auto flex w-full max-w-6xl items-center gap-3 px-6 py-3 md:gap-6">
        <Link to="/" aria-label="Séptima Beauty Clinic, ir al inicio" className="flex items-center">
          <BrandWordmark />
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {SECTIONS.map((section) => (
            <Link key={section.hash} to="/" hash={section.hash} className={linkClass}>
              {section.label}
            </Link>
          ))}

          <Link
            to="/catalogo"
            className={linkClass}
            activeProps={{ className: 'bg-brand-beige/40 text-foreground dark:bg-accent' }}
          >
            Servicios y catálogo
          </Link>
        </div>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <ThemeToggle />

          {user ? (
            <Button size="sm" variant="ghost" render={<Link to="/console" />}>
              Abrir consola
            </Button>
          ) : null}

          <a
            href={bookingUrl(clinic)}
            {...(isExternal(bookingUrl(clinic)) ? { target: '_blank', rel: 'noreferrer' } : {})}
            className={pillClass('solid', 'h-9 px-4 sm:h-10 sm:px-5')}
          >
            Reservar
          </a>

          <Menu>
            <MenuTrigger
              render={
                <Button size="icon" variant="ghost" className="md:hidden" aria-label="Abrir menú" />
              }
            >
              <Icon name="menu" />
            </MenuTrigger>
            <MenuPopup align="end" className="w-56">
              {SECTIONS.map((section) => (
                <MenuLinkItem key={section.hash} render={<Link to="/" hash={section.hash} />}>
                  {section.label}
                </MenuLinkItem>
              ))}
              <MenuSeparator />
              <MenuLinkItem render={<Link to="/catalogo" />}>Servicios y catálogo</MenuLinkItem>
            </MenuPopup>
          </Menu>
        </div>
      </nav>
    </header>
  )
}
