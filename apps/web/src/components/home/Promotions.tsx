import { ImageSlot } from '#/components/ImageSlot.tsx'
import { Reveal } from '#/components/Reveal.tsx'
import { bookingUrl, useClinic } from '#/lib/clinic.ts'
import type { Promotion } from '@septima/shared'
import { EdgeCarousel } from './EdgeCarousel'
import { PillLink } from './PillLink'
import { SectionHeading } from './SectionHeading'

export function Promotions({ promotions }: { promotions: Array<Promotion> }) {
  const clinic = useClinic()

  if (promotions.length === 0) {
    return null
  }

  return (
    <section
      id="promociones"
      aria-labelledby="promociones-title"
      className="scroll-mt-20 py-16 md:py-28"
    >
      <Reveal>
        <SectionHeading
          id="promociones-title"
          title="Promociones"
          description="Una promoción distinta cada día de la semana."
        />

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
                  <p className="font-medium text-brand-gold-dark text-sm dark:text-brand-gold-light">
                    Solo los {promotion.day.toLowerCase()}
                  </p>
                  <h3 className="mt-2 font-semibold text-xl tracking-tight">{promotion.title}</h3>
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
      </Reveal>
    </section>
  )
}
