import { Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import BrandWordmark from '#/components/BrandWordmark.tsx'
import { Icon } from '#/components/Icon.tsx'
import { MegaNav, MegaNavContent } from '#/components/MegaNav.tsx'
import type { MegaNavSection } from '#/components/MegaNav.tsx'
import { pillClass } from '#/components/home/PillLink.tsx'
import { Button } from '#/components/ui/button.tsx'
import { bookingUrl, isExternal, useCategories, useClinic, usePromotions } from '#/lib/clinic.ts'
import { cn } from '#/lib/utils.ts'

/**
 * La cabecera no invita a iniciar sesión: quien entra al sitio es clientela, y
 * el acceso del equipo vive discreto en el pie, que cambia de nombre cuando hay
 * sesión abierta.
 *
 * Las secciones van pegadas al logo, como una barra de sitio; lo que queda a la
 * derecha son las acciones. Arriba de todo la barra va de borde a borde y al
 * bajar se despega, se encoge y queda flotando sobre el contenido.
 */

/** Las anclas de la portada. Promociones y catálogo arman su propio panel. */
const SECTIONS = [
  { value: 'resenas', label: 'Reseñas', hash: 'resenas' },
  { value: 'nosotros', label: 'Nosotros', hash: 'nosotros' },
  { value: 'visitanos', label: 'Visitanos', hash: 'visitanos' },
] as const

const PROMOTIONS_VALUE = 'promociones'
const CATALOG_VALUE = 'catalogo'

export default function SiteHeader() {
  const clinic = useClinic()
  const categories = useCategories()
  const promotions = usePromotions()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    let last = false

    const update = () => {
      const next = window.scrollY > 0

      if (next !== last) {
        last = next
        setScrolled(next)
      }
    }

    update()
    window.addEventListener('scroll', update, { passive: true })

    return () => window.removeEventListener('scroll', update)
  }, [])

  /**
   * Una sola identidad por sección: el menú mide sus paneles con esto. Las
   * promociones abren la lista con su vista previa; sin nada publicado quedan
   * como el ancla de siempre.
   */
  const sections = useMemo<Array<MegaNavSection>>(
    () => [
      promotions.length === 0
        ? { value: PROMOTIONS_VALUE, label: 'Promociones', hash: 'promociones' }
        : {
            value: PROMOTIONS_VALUE,
            label: 'Promociones',
            preview: true,
            groups: [
              {
                links: promotions.map((promotion) => ({
                  label: promotion.title,
                  description: promotion.description,
                  // El día ya va en el título de casi todas: no se repite.
                  meta: promotion.title.toLowerCase().startsWith(promotion.day.toLowerCase())
                    ? undefined
                    : promotion.day,
                  image: promotion.image,
                  hash: 'promociones',
                })),
              },
            ],
          },
      ...SECTIONS,
      {
        value: CATALOG_VALUE,
        label: 'Servicios y catálogo',
        groups: [
          {
            title: 'Servicios',
            links: categories.services.map((category) => ({
              label: category.name,
              to: '/catalogo' as const,
              search: { categoria: [category.slug] },
            })),
          },
          {
            title: 'Productos',
            links: categories.products.map((category) => ({
              label: category.name,
              to: '/catalogo' as const,
              search: { categoria: [category.slug] },
            })),
          },
        ],
        empty: 'Todavía no hay categorías publicadas. Escribinos y te contamos qué hay.',
        feature: {
          title: 'Todo el catálogo',
          description: 'El inventario completo, con precios y duración.',
          cta: 'Ver catálogo',
          to: '/catalogo' as const,
        },
      },
    ],
    [categories, promotions],
  )

  const booking = bookingUrl(clinic)

  return (
    <header
      className={cn(
        // La cabecera no pinta nada: solo la cápsula de adentro es opaca, así
        // el contenido pasa por detrás y asoma por arriba y por los costados en
        // vez de quedar rebanado contra una franja. El relleno de arriba suma
        // la altura de la barra de estado, que con `viewport-fit` en `cover` se
        // dibuja sobre la página, y el marco queda transparente al tacto para
        // que lo que se ve en los márgenes también se pueda tocar.
        'pointer-events-none sticky top-0 z-50 px-3 pt-[calc(--spacing(2)+env(safe-area-inset-top,0px))] sm:px-4 print:hidden',
      )}
    >
      {/*
        La fila de contenido tiene medidas fijas y no se mueve nunca. La cáscara
        de atrás es siempre opaca y del color de la página: la cápsula flota
        sobre el contenido en los dos estados y al scrollear solo se le agregan
        borde y sombra. Como la caja es la misma en los dos estados, ningún
        texto ni botón se corre de lugar y el encabezado tampoco cambia de alto
        en el flujo. El radio `full` es el mismo del botón de reservar, así las
        esquinas quedan concéntricas.
      */}
      <div className="pointer-events-auto relative mx-auto w-full max-w-6xl">
        <div
          aria-hidden="true"
          className={cn(
            // Siempre opaca: la cápsula tapa el contenido que pasa por detrás
            // desde el primer píxel. Si el fondo dependiera del scroll, entre
            // el evento y el render quedaría un instante a la vista.
            'pointer-events-none absolute inset-0 rounded-full border bg-background transition-shadow duration-200 motion-reduce:transition-none',
            scrolled ? 'border-border shadow-lg/10' : 'border-transparent',
          )}
        />

        <div className="relative flex h-14 items-center gap-3 px-2 lg:h-16 lg:gap-6 lg:px-3">
          <Link
            to="/"
            aria-label="Séptima Beauty Clinic, ir al inicio"
            className="flex shrink-0 items-center rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
          >
            <BrandWordmark name={clinic.name} nameRest={clinic.nameRest} />
          </Link>

          <MegaNav className="hidden lg:flex" sections={sections} />

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <a
              href={booking}
              {...(isExternal(booking) ? { target: '_blank', rel: 'noreferrer' } : {})}
              className={pillClass('solid', 'h-10 px-4 lg:px-5')}
            >
              Reservar
            </a>

            <Button
              aria-controls="site-sheet"
              aria-expanded={sheetOpen}
              aria-label={sheetOpen ? 'Cerrar menú' : 'Abrir menú'}
              className="lg:hidden"
              onClick={() => setSheetOpen(!sheetOpen)}
              size="icon-sm"
              variant="ghost"
            >
              <Icon name={sheetOpen ? 'close' : 'menu'} />
            </Button>
          </div>
        </div>
      </div>

      {sheetOpen ? (
        <div
          id="site-sheet"
          className={cn(
            'pointer-events-auto mx-auto mt-2 max-h-[calc(100dvh-5rem)] w-full max-w-6xl overflow-y-auto rounded-2xl border border-border bg-background shadow-lg lg:hidden',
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
                    <Icon
                      name="arrowDown"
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
                      <MegaNavContent
                        mode="sheet"
                        section={section}
                        onNavigate={() => setSheetOpen(false)}
                      />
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
        </div>
      ) : null}
    </header>
  )
}
