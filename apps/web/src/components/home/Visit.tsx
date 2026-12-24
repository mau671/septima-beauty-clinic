import { Icon } from '#/components/Icon.tsx'
import { Reveal } from '#/components/Reveal.tsx'
import { bookingUrl, hoursSummary, mapsEmbedUrl, mapsUrl, useClinic } from '#/lib/clinic.ts'
import { PillLink } from './PillLink'

export function Visit() {
  const clinic = useClinic()

  return (
    <section
      id="visitanos"
      aria-labelledby="visitanos-title"
      className="scroll-mt-20 py-16 md:py-32"
    >
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 md:grid-cols-[1fr_1.25fr] md:gap-16">
        <Reveal className="order-2 md:order-1">
          <h2
            id="visitanos-title"
            className="font-display text-4xl text-brand-ink-strong tracking-tight sm:text-5xl dark:text-foreground"
          >
            Visitanos
          </h2>

          <p className="mt-8 font-semibold text-2xl tracking-tight">{clinic.place}</p>
          <p className="mt-1 text-muted-foreground">{clinic.address}</p>

          <dl className="mt-8 max-w-sm space-y-3">
            {hoursSummary(clinic.hours).map((row) => (
              <div key={row.days} className="flex items-baseline justify-between gap-6">
                <dt className="text-muted-foreground">{row.days}</dt>
                <dd className="font-medium tabular-nums">{row.time}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-10 flex flex-wrap gap-3">
            {/* Sin WhatsApp llevaría a esta misma sección. */}
            {clinic.whatsapp ? <PillLink href={bookingUrl(clinic)}>Reservar cita</PillLink> : null}
            <PillLink href={mapsUrl(clinic)} variant="soft">
              <Icon name="location" className="size-4" />
              Cómo llegar
            </PillLink>
          </div>
        </Reveal>

        <Reveal delay={150} className="order-1 md:order-2">
          {/* El iframe se pasa de la tarjeta por los cuatro lados. Así la ficha
              del lugar (arriba a la izquierda) y la barra de abajo con los
              atajos y "Datos del mapa" caen fuera del recorte, que es lo único
              que se puede controlar en un iframe de otro origen. Las medidas van
              en píxeles porque esos avisos también son de tamaño fijo, y como el
              recorte es simétrico el centro del mapa no se mueve. */}
          <div className="relative aspect-square w-full overflow-hidden rounded-[3rem] bg-muted ring-1 ring-black/5 dark:ring-white/10">
            <iframe
              title={`Mapa de ${clinic.name} ${clinic.nameRest}`}
              src={mapsEmbedUrl(clinic)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="pointer-events-none absolute -top-[170px] -left-[300px] h-[calc(100%_+_340px)] w-[calc(100%_+_600px)] max-w-none border-0"
            />
          </div>
        </Reveal>
      </div>
    </section>
  )
}
