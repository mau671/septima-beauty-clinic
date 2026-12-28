import { Reveal } from '#/components/Reveal.tsx'
import { formatDay } from '#/lib/format.ts'
import type { NewsItem } from '#/lib/storefront.server.ts'
import { SectionHeading } from './SectionHeading'

export function News({ news }: { news: Array<NewsItem> }) {
  if (news.length === 0) {
    return null
  }

  return (
    <section id="noticias" aria-labelledby="noticias-title" className="scroll-mt-20 py-16 md:py-28">
      <Reveal>
        <SectionHeading id="noticias-title" title="Noticias" />
        <div className="mx-auto mt-8 grid w-full max-w-6xl items-start gap-6 px-6 md:grid-cols-2">
          {news.map((item) => (
            <NewsCard key={item.id} {...item} />
          ))}
        </div>
      </Reveal>
    </section>
  )
}

/** La misma tarjeta en el sitio y en la vista previa del panel. */
export function NewsCard({ title, body, image, date }: Omit<NewsItem, 'id'>) {
  return (
    <article className="overflow-hidden rounded-[2rem] bg-background/90 shadow-[0_24px_60px_-36px] shadow-brand-ink/30 dark:bg-card">
      {image ? (
        <img alt="" className="aspect-[16/10] w-full object-cover" loading="lazy" src={image} />
      ) : null}
      <div className="p-6">
        {date ? (
          <p className="text-brand-gold-dark text-sm dark:text-brand-gold-light">
            {formatDay(date)}
          </p>
        ) : null}
        <h3 className="break-words font-semibold text-xl tracking-tight">{title}</h3>
        <p className="mt-2 whitespace-pre-line break-words text-muted-foreground text-sm leading-relaxed">
          {body}
        </p>
      </div>
    </article>
  )
}
