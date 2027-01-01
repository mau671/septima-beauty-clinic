import { Icon } from '#/components/Icon.tsx'
import { Reveal } from '#/components/Reveal.tsx'
import type { PublicReview } from '@septima/shared'
import { useMediaQuery } from '#/hooks/use-media-query.ts'
import { GOOGLE_REVIEWS_URL, GOOGLE_WRITE_REVIEW_URL } from '#/lib/clinic.ts'
import { cn } from '#/lib/utils.ts'
import { EdgeCarousel } from './EdgeCarousel'
import { SectionHeading } from './SectionHeading'

const dateFormatter = new Intl.DateTimeFormat('es-CR', { month: 'long', year: 'numeric' })

/**
 * Reparte las reseñas en páginas del mismo tamaño en vez de llenar la primera y
 * dejar la última a medias. Una última página corta deja un hueco a la derecha
 * que, al dar la vuelta al carrusel, se lee como un espacio enorme entre la
 * última página y la primera.
 */
function chunk<T>(items: Array<T>, size: number): Array<Array<T>> {
  const count = Math.max(1, Math.ceil(items.length / size))
  const base = Math.floor(items.length / count)
  const extra = items.length % count
  const pages: Array<Array<T>> = []
  let cursor = 0

  for (let index = 0; index < count; index += 1) {
    const take = base + (index < extra ? 1 : 0)

    pages.push(items.slice(cursor, cursor + take))
    cursor += take
  }

  return pages
}

export function Reviews({ reviews }: { reviews: Array<PublicReview> }) {
  const large = useMediaQuery('lg')
  const medium = useMediaQuery('sm')
  const pageSize = large ? 6 : medium ? 4 : 2
  const pages = chunk(reviews, pageSize)

  return (
    <section id="resenas" aria-labelledby="resenas-title" className="scroll-mt-20 py-16 md:py-28">
      <Reveal>
        <SectionHeading id="resenas-title" title="Reseñas" />

        {reviews.length === 0 ? (
          <p className="mx-auto mt-8 w-full max-w-6xl px-6 text-muted-foreground">
            Todavía no hay reseñas publicadas.{' '}
            <a
              href={GOOGLE_REVIEWS_URL}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4 hover:text-foreground"
            >
              Ver reseñas en Google
            </a>{' '}
            o{' '}
            <a
              href={GOOGLE_WRITE_REVIEW_URL}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4 hover:text-foreground"
            >
              dejar la tuya
            </a>
            .
          </p>
        ) : (
          <div className="mt-8">
            <EdgeCarousel
              key={pageSize}
              label="Reseñas"
              items={pages}
              getKey={(_, index) => `pagina-${index}`}
              itemClassName="w-full"
              renderItem={(page) => (
                <ul
                  className={cn(
                    'grid auto-rows-fr gap-5 sm:grid-cols-2',
                    // Con cuatro o dos reseñas la página se llena en dos
                    // columnas; con tres o seis entra una tercera.
                    page.length === 3 || page.length === 6 ? 'lg:grid-cols-3' : null,
                  )}
                >
                  {page.map((review) => (
                    <ReviewCard key={review.id} review={review} />
                  ))}
                </ul>
              )}
            />
          </div>
        )}
      </Reveal>
    </section>
  )
}

function ReviewCard({ review }: { review: PublicReview }) {
  return (
    <li className="flex flex-col rounded-[1.75rem] bg-background/90 p-6 shadow-[0_20px_50px_-34px] shadow-brand-ink/30 dark:bg-card">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium">{review.authorName}</p>
        <Stars rating={review.rating} />
      </div>
      <blockquote className="mt-3 flex-1 text-pretty text-muted-foreground leading-relaxed">
        “{review.body}”
      </blockquote>
      {review.date ? (
        <p className="mt-4 text-muted-foreground text-xs">
          {dateFormatter.format(new Date(`${review.date}T12:00:00`))}
        </p>
      ) : null}
    </li>
  )
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={`${rating} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Icon
          key={value}
          name="star"
          className={cn(
            'size-3.5',
            value <= rating ? 'fill-current text-brand-gold' : 'text-brand-beige-dark',
          )}
        />
      ))}
    </span>
  )
}
