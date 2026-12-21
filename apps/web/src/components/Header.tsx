import { Link } from '@tanstack/react-router'
import type { Review, Service, SessionUser } from '@septima/shared'
import { ChevronDownIcon, MenuIcon, XIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import BrandLogo from '#/components/BrandLogo.tsx'
import { MegaNav, MegaNavContent } from '#/components/MegaNav.tsx'
import type { MegaNavSection } from '#/components/MegaNav.tsx'
import { Button } from '#/components/ui/button.tsx'
import { cn } from '#/lib/utils.ts'

/**
 * La cabecera no invita a iniciar sesión: quien entra al sitio es clientela.
 * Con sesión abierta aparece el acceso a la consola, sin sesión el enlace vive
 * discreto en el pie.
 *
 * Las secciones van pegadas al logo y a su nombre, como una barra de sitio: lo
 * que queda a la derecha son las acciones. Los menús flotantes comparten un
 * solo panel que se transforma al cambiar de sección (ver `MegaNav`).
 */

const SERVICE_LINKS = 6
const REVIEW_LINKS = 3
const REVIEW_BODY = 90

const priceFormatter = new Intl.NumberFormat('es-CR', {
  style: 'currency',
  currency: 'CRC',
  maximumFractionDigits: 0,
})

function formatPrice(cents: number): string {
  return priceFormatter.format(cents / 100)
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text
}

function buildSections(services: Array<Service>, reviews: Array<Review>): Array<MegaNavSection> {
  return [
    {
      value: 'servicios',
      label: 'Servicios',
      groups: [
        {
          title: 'Catálogo',
          links: services.slice(0, SERVICE_LINKS).map((service) => ({
            label: service.name,
            description: service.description ?? undefined,
            meta: `${service.durationMinutes} min · ${formatPrice(service.priceCents)}`,
            hash: 'servicios',
          })),
        },
      ],
      empty: 'Todavía no hay servicios publicados. Escribinos y te contamos qué hay disponible.',
      feature: {
        title: 'Duración y precio',
        description: 'El catálogo completo, en una sola tabla.',
        cta: 'Ver servicios',
        hash: 'servicios',
      },
      footer: 'Los precios se confirman al reservar.',
    },
    {
      value: 'resenas',
      label: 'Reseñas',
      groups: [
        {
          title: 'Publicadas',
          links: reviews.slice(0, REVIEW_LINKS).map((review) => ({
            label: review.authorName,
            description: clip(review.body, REVIEW_BODY),
            meta: `${review.rating} de 5`,
            hash: 'resenas',
          })),
        },
      ],
      empty:
        'Todavía no hay reseñas publicadas. Las que llegan pasan por revisión antes de aparecer.',
      feature: {
        title: 'Reseñas revisadas',
        description: 'Cada una pasa por moderación antes de publicarse.',
        cta: 'Leer reseñas',
        hash: 'resenas',
      },
      footer: `${reviews.length} ${reviews.length === 1 ? 'reseña publicada' : 'reseñas publicadas'}.`,
    },
    { value: 'precios', label: 'Precios', hash: 'servicios' },
    { value: 'contacto', label: 'Contacto', hash: 'contacto' },
  ]
}

export default function SiteHeader({
  user,
  services,
  reviews,
}: {
  user: SessionUser | null
  services: Array<Service>
  reviews: Array<Review>
}) {
  const sections = useMemo(() => buildSections(services, reviews), [services, reviews])
  const [sheetOpen, setSheetOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  /**
   * Arriba de todo la barra va pegada a los bordes; al bajar se despega, se
   * encoge y queda flotando sobre el contenido, con sombra y esquinas redondas.
   */
  const [floating, setFloating] = useState(false)

  useEffect(() => {
    const update = () => setFloating(window.scrollY > 12)

    update()
    window.addEventListener('scroll', update, { passive: true })

    return () => window.removeEventListener('scroll', update)
  }, [])

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b transition-[padding,border-color] duration-300 ease-out motion-reduce:transition-none',
        floating ? 'border-transparent px-3 pt-2 pb-1 sm:px-4 lg:pt-3' : 'border-border p-0',
      )}
    >
      <div
        className={cn(
          'mx-auto flex w-full max-w-6xl items-center gap-3 border bg-background/90 px-4 backdrop-blur transition-[height,border-radius,border-color,box-shadow,background-color] duration-300 ease-out sm:px-6 lg:gap-6 motion-reduce:transition-none',
          floating
            ? 'h-14 rounded-2xl border-border bg-background/95 shadow-lg/10 lg:h-16'
            : 'h-18 border-transparent lg:h-22',
        )}
      >
        <Link
          to="/"
          aria-label="Séptima Beauty Clinic, ir al inicio"
          className="flex shrink-0 items-center gap-3 rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
        >
          <BrandLogo
            className={cn(
              'w-auto transition-[height] duration-300 motion-reduce:transition-none',
              floating ? 'h-9 lg:h-10' : 'h-11 lg:h-12',
            )}
          />
          <span
            className={cn(
              'hidden font-heading font-medium tracking-tight transition-[font-size] duration-300 sm:block motion-reduce:transition-none',
              floating ? 'text-[15px] lg:text-base' : 'text-base lg:text-lg',
            )}
          >
            Séptima Beauty Clinic
          </span>
        </Link>

        <MegaNav className="hidden xl:flex" sections={sections} />

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {user ? (
            <Button size="sm" variant="outline" render={<Link to="/console" />}>
              Abrir consola
            </Button>
          ) : null}

          <Button className="h-10 px-4 sm:h-10" size="lg" render={<Link to="/" hash="contacto" />}>
            Reservar cita
          </Button>

          <Button
            aria-controls="site-sheet"
            aria-expanded={sheetOpen}
            aria-label={sheetOpen ? 'Cerrar menú' : 'Abrir menú'}
            className="xl:hidden"
            onClick={() => setSheetOpen(!sheetOpen)}
            size="icon-lg"
            variant="ghost"
          >
            {sheetOpen ? <XIcon /> : <MenuIcon />}
          </Button>
        </div>
      </div>

      {sheetOpen ? (
        <div
          id="site-sheet"
          className={cn(
            'mx-auto max-h-[calc(100dvh-4.5rem)] w-full max-w-6xl overflow-y-auto border-border bg-background shadow-lg xl:hidden',
            floating ? 'mt-2 rounded-2xl border' : 'border-t',
          )}
        >
          <ul className="mx-auto grid w-full max-w-6xl list-none p-0">
            {sections.map((section) =>
              section.groups ? (
                <li key={section.value} className="border-b border-border/60 px-4 last:border-b-0">
                  <button
                    type="button"
                    aria-expanded={expanded === section.value}
                    className="flex min-h-12 w-full items-center justify-between gap-2 text-left font-medium text-base"
                    onClick={() => setExpanded(expanded === section.value ? null : section.value)}
                  >
                    {section.label}
                    <ChevronDownIcon
                      aria-hidden="true"
                      className={cn(
                        'size-4 text-muted-foreground transition-transform duration-300 motion-reduce:transition-none',
                        expanded === section.value && 'rotate-180',
                      )}
                    />
                  </button>
                  <div
                    className={cn(
                      'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
                      expanded === section.value ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                    )}
                  >
                    <div className="overflow-hidden" inert={expanded !== section.value}>
                      <MegaNavContent section={section} onNavigate={() => setSheetOpen(false)} />
                    </div>
                  </div>
                </li>
              ) : (
                <li key={section.value} className="border-b border-border/60 px-4 last:border-b-0">
                  <Link
                    to="/"
                    hash={section.hash}
                    className="flex min-h-12 items-center font-medium text-base"
                    onClick={() => setSheetOpen(false)}
                  >
                    {section.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
          <div className="border-t border-border p-4">
            <Button
              className="w-full"
              size="lg"
              render={<Link to="/" hash="contacto" onClick={() => setSheetOpen(false)} />}
            >
              Reservar cita
            </Button>
          </div>
        </div>
      ) : null}
    </header>
  )
}
