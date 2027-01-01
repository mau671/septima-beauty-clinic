import { ImageSlot } from '#/components/ImageSlot.tsx'
import { Reveal } from '#/components/Reveal.tsx'
import { bookingUrl, useClinic } from '#/lib/clinic.ts'
import type { Promotion } from '@septima/shared'
import { EdgeCarousel } from './EdgeCarousel'
import { PillLink } from './PillLink'
import { SectionHeading } from './SectionHeading'

export function Promotions({ promotions }: { promotions: Array<Promotion> }) {
  const clinic = useClinic()

  return (
    <section
      id="promociones"
      aria-labelledby="promociones-title"
      className="scroll-mt-20 py-16 md:py-28"
    >
      <Reveal>
        <SectionHeading id="promociones-title" title="Promociones" />

        {promotions.length === 0 ? (
          <p className="mx-auto mt-8 w-full max-w-6xl px-6 text-muted-foreground">
            Promociones pendientes.
          </p>
        ) : (
          <div className="mt-8">
            <EdgeCarousel
              label="Promociones"
              items={promotions}
              getKey={(promotion) => promotion.id}
              itemClassName="w-[82%] sm:w-[26rem] lg:w-[34rem]"
              renderItem={(promotion, index) => (
                <article className="flex h-full gap-5 rounded-[2rem] bg-background/90 p-4 shadow-[0_24px_60px_-36px] shadow-brand-ink/30 dark:bg-card">
                  <ImageSlot
                    src={promotion.image}
                    alt={promotion.title}
                    tone={index % 2 === 0 ? 'blush' : 'beige'}
                    className="aspect-[3/4] w-2/5 shrink-0 rounded-[1.5rem_1.5rem_1.5rem_4rem]"
                  />
                  <div className="flex min-w-0 flex-1 flex-col py-2 pr-2">
                    <h3 className="font-semibold text-xl tracking-tight">
                      <DayLead day={promotion.day} title={promotion.title} />
                    </h3>
                    <p className="mt-2 text-pretty text-muted-foreground text-sm leading-relaxed">
                      {promotion.description}
                    </p>
                    <PillLink
                      href={bookingUrl(
                        clinic,
                        `Hola, quiero reservar la promoción "${promotion.title}".`,
                      )}
                      className="mt-auto h-10 self-start px-5"
                    >
                      Reservar
                    </PillLink>
                  </div>
                </article>
              )}
            />
          </div>
        )}
      </Reveal>
    </section>
  )
}

/**
 * El día ya está en el título ("Martes de faciales"), así que en vez de
 * repetirlo arriba con la línea "Solo los martes" se pinta en el dorado de la
 * marca. Si el título no arranca con el día, se muestra tal cual.
 */
function DayLead({ title, day }: { title: string; day: string }) {
  if (!day || !title.toLowerCase().startsWith(day.toLowerCase())) {
    return <>{title}</>
  }

  return (
    <>
      <span className="text-brand-gold-dark underline decoration-2 underline-offset-4 dark:text-brand-gold-light">
        {title.slice(0, day.length)}
      </span>
      {title.slice(day.length)}
    </>
  )
}
