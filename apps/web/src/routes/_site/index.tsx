import { Link, createFileRoute, getRouteApi } from '@tanstack/react-router'
import type { Review, Service } from '@septima/shared'
import { Button } from '#/components/ui/button.tsx'

export const Route = createFileRoute('/_site/')({
  component: LandingPage,
})

/** La landing muestra el catálogo y las reseñas que ya cargó el layout del sitio. */
const siteRoute = getRouteApi('/_site')

const priceFormatter = new Intl.NumberFormat('es-CR', {
  style: 'currency',
  currency: 'CRC',
  maximumFractionDigits: 0,
})

function formatPrice(cents: number): string {
  return priceFormatter.format(cents / 100)
}

function LandingPage() {
  const { services, reviews } = siteRoute.useLoaderData()

  return (
    <div className="mx-auto w-full max-w-4xl px-6">
      <section className="py-20 sm:py-28">
        <h1 className="max-w-xl text-balance font-heading font-medium text-3xl leading-tight tracking-tight sm:text-5xl">
          Cada servicio con su propio tiempo
        </h1>
        <p className="mt-5 max-w-md text-pretty text-muted-foreground">
          Centro de estética con atención personalizada. El catálogo con la duración y el precio de
          cada servicio, y las reseñas de quienes pasaron por acá.
        </p>
        <div className="mt-8">
          <Button size="lg" render={<Link to="/" hash="servicios" />}>
            Ver servicios
          </Button>
        </div>
      </section>

      <section id="servicios" className="scroll-mt-28 border-t border-border py-14">
        <h2 className="font-heading font-medium text-xl">Servicios</h2>

        {services.length === 0 ? (
          <p className="mt-4 max-w-md text-pretty text-muted-foreground text-sm">
            Todavía no hay servicios publicados. Escribinos por WhatsApp o Instagram y te contamos
            qué hay disponible.
          </p>
        ) : (
          <table className="mt-6 w-full border-collapse text-left text-sm">
            <thead>
              <tr className="text-muted-foreground">
                <th className="pb-2 font-normal">Servicio</th>
                <th className="pb-2 text-right font-normal">Duración</th>
                <th className="pb-2 text-right font-normal">Precio</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service: Service) => (
                <tr key={service.id} className="border-border border-t">
                  <td className="py-3 pr-4">
                    {service.name}
                    {service.description ? (
                      <span className="mt-0.5 block text-muted-foreground">
                        {service.description}
                      </span>
                    ) : null}
                  </td>
                  <td className="py-3 text-right text-muted-foreground tabular-nums">
                    {service.durationMinutes} min
                  </td>
                  <td className="py-3 text-right tabular-nums">
                    {formatPrice(service.priceCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section id="resenas" className="scroll-mt-28 border-t border-border py-14">
        <h2 className="font-heading font-medium text-xl">Reseñas</h2>

        {reviews.length === 0 ? (
          <p className="mt-4 max-w-md text-pretty text-muted-foreground text-sm">
            Todavía no hay reseñas publicadas. Las que llegan pasan por revisión antes de aparecer
            acá.
          </p>
        ) : (
          <ul className="mt-6 grid list-none grid-cols-1 gap-8 p-0 sm:grid-cols-2">
            {reviews.map((review: Review) => (
              <li key={review.id}>
                <blockquote className="text-pretty">“{review.body}”</blockquote>
                <p className="mt-2 text-muted-foreground text-sm">
                  {review.authorName} · {review.rating} de 5
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="contacto" className="scroll-mt-28 border-t border-border py-14">
        <h2 className="font-heading font-medium text-xl">Reservar cita</h2>
        <p className="mt-4 max-w-md text-pretty text-muted-foreground">
          Las citas se coordinan por WhatsApp o Instagram, los canales que usa el centro.
        </p>
      </section>
    </div>
  )
}
