import { Icon } from '#/components/Icon.tsx'
import { Reveal } from '#/components/Reveal.tsx'
import type { PublicReview } from '@septima/shared'
import { useMediaQuery } from '#/hooks/use-media-query.ts'
import { cn } from '#/lib/utils.ts'
import { EdgeCarousel } from './EdgeCarousel'
import { SectionHeading } from './SectionHeading'

const dateFormatter = new Intl.DateTimeFormat('es-CR', { month: 'long', year: 'numeric' })

function chunk<T>(items: Array<T>, size: number): Array<Array<T>> {
  const pages: Array<Array<T>> = []

  for (let index = 0; index < items.length; index += size) {
    pages.push(items.slice(index, index + size))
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
        <SectionHeading
          id="resenas-title"
          title="Reseñas"
          description="Lo que cuentan quienes ya nos visitaron."
        />

        {reviews.length === 0 ? (
          <p className="mx-auto mt-8 w-full max-w-6xl px-6 text-muted-foreground">
            Todavía no hay reseñas publicadas.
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
                <ul className="grid auto-rows-fr gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
