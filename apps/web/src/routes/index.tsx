import { createFileRoute, Link } from '@tanstack/react-router'
import type { Review, Service } from '@septima/shared'
import { Badge } from '#/components/ui/badge.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '#/components/ui/card.tsx'
import { loadLanding } from '#/lib/session'

export const Route = createFileRoute('/')({
  loader: () => loadLanding(),
  component: LandingPage,
})

const priceFormatter = new Intl.NumberFormat('es-CR', {
  style: 'currency',
  currency: 'CRC',
  maximumFractionDigits: 0,
})

function formatPrice(cents: number): string {
  return priceFormatter.format(cents / 100)
}

function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`
  }

  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

function LandingPage() {
  const { services, reviews } = Route.useLoaderData()

  return (
    <div className="mx-auto w-full max-w-5xl px-4">
      <section className="grid items-center gap-10 py-16 sm:py-24 md:grid-cols-[1.15fr_0.85fr]">
        <div>
          <p className="flex items-center gap-3 font-medium text-brand-dark text-sm uppercase tracking-[0.2em]">
            <span aria-hidden="true" className="h-px w-8 bg-brand" />
            Centro de estética
          </p>
          <h1 className="mt-4 max-w-2xl text-balance font-heading font-semibold text-4xl leading-tight tracking-tight sm:text-5xl">
            Séptima Beauty Clinic
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-lg text-muted-foreground">
            Atención personalizada, con un protocolo y un tiempo propios para cada servicio. Acá vas
            a encontrar el catálogo completo y, muy pronto, la reserva en línea.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            <Button size="lg" render={<Link to="/" hash="servicios" />}>
              Ver servicios
            </Button>
            <Button variant="outline" size="lg" render={<Link to="/" hash="contacto" />}>
              Reservar cita
            </Button>
          </div>
        </div>

        <div className="hidden justify-self-center md:block">
          <img
            src="/brand/logo-oficial.webp"
            alt=""
            width={945}
            height={984}
            className="h-60 w-auto lg:h-72"
          />
        </div>
      </section>

      <section id="servicios" className="scroll-mt-20 border-t border-border py-14">
        <h2 className="font-heading font-semibold text-2xl tracking-tight">Servicios</h2>
        <p className="mt-2 max-w-xl text-muted-foreground text-sm">
          Cada servicio indica su duración y su precio, que es lo que la agenda respeta al reservar.
        </p>

        {services.length === 0 ? (
          <p className="mt-8 rounded-xl border border-border border-dashed px-4 py-10 text-center text-muted-foreground text-sm">
            Estamos cargando el catálogo. Mientras tanto, escribinos y te contamos qué servicios hay
            disponibles.
          </p>
        ) : (
          <ul className="mt-8 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2">
            {services.map((service: Service) => (
              <li key={service.id}>
                <Card className="h-full">
                  <CardHeader>
                    <CardTitle>{service.name}</CardTitle>
                    <CardDescription>{formatDuration(service.durationMinutes)}</CardDescription>
                  </CardHeader>
                  <CardPanel className="flex flex-col gap-3">
                    {service.description ? (
                      <p className="text-muted-foreground text-sm">{service.description}</p>
                    ) : null}
                    <Badge variant="outline" className="self-start border-brand/40 text-brand-dark">
                      {formatPrice(service.priceCents)}
                    </Badge>
                  </CardPanel>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="resenas" className="scroll-mt-20 border-t border-border py-14">
        <h2 className="font-heading font-semibold text-2xl tracking-tight">Reseñas</h2>
        <p className="mt-2 max-w-xl text-muted-foreground text-sm">
          Las publicamos después de revisarlas, así lo que se lee acá lo escribió una clienta de
          verdad.
        </p>

        {reviews.length === 0 ? (
          <p className="mt-8 rounded-xl border border-border border-dashed px-4 py-10 text-center text-muted-foreground text-sm">
            Todavía no hay reseñas publicadas.
          </p>
        ) : (
          <ul className="mt-8 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review: Review) => (
              <li key={review.id}>
                <Card className="h-full">
                  <CardHeader>
                    <CardTitle className="text-base">{review.authorName}</CardTitle>
                    <CardDescription>
                      <span aria-label={`${review.rating} de 5`} className="text-brand">
                        {'★'.repeat(review.rating)}
                        {'☆'.repeat(5 - review.rating)}
                      </span>
                    </CardDescription>
                  </CardHeader>
                  <CardPanel>
                    <p className="text-pretty text-sm">{review.body}</p>
                  </CardPanel>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="contacto" className="scroll-mt-20 border-t border-border py-14">
        <Card>
          <CardHeader>
            <CardTitle>Reservar cita</CardTitle>
            <CardDescription>
              Por ahora las citas se coordinan por WhatsApp o por Instagram, que son los canales que
              el centro ya usa.
            </CardDescription>
          </CardHeader>
          <CardPanel>
            <p className="max-w-2xl text-muted-foreground text-sm">
              La reserva en línea llega con el panel de administración: vas a poder elegir servicio,
              ver los horarios libres y recibir el recordatorio por correo. Si sos parte del equipo,
              el acceso está en el pie de la página.
            </p>
          </CardPanel>
        </Card>
      </section>
    </div>
  )
}
