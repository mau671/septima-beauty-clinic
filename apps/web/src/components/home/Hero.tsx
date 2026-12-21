import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import BrandLogo from '#/components/BrandLogo.tsx'
import { Icon } from '#/components/Icon.tsx'
import { ImageSlot } from '#/components/ImageSlot.tsx'
import type { Category, HeroSlide } from '@septima/shared'
import { bookingUrl, mapsUrl, useClinic } from '#/lib/clinic.ts'
import { cn } from '#/lib/utils.ts'
import { PillLink, pillClass } from './PillLink'

const SLIDE_MS = 6500

export function Hero({
  categories,
  slides,
}: {
  categories: Array<Category>
  slides: Array<HeroSlide>
}) {
  const clinic = useClinic()

  return (
    <section className="relative isolate overflow-hidden md:min-h-[min(88svh,52rem)]">
      <HeroCarousel slides={slides} />

      <div className="relative mx-auto flex w-full max-w-6xl px-6 pt-4 pb-16 md:min-h-[min(88svh,52rem)] md:items-center md:pt-16 md:pb-24">
        <div className="max-w-xl md:w-1/2">
          <h1 className="font-heading text-brand-ink-strong dark:text-foreground">
            <span className="block font-bold text-[clamp(4rem,10vw,8rem)] leading-[0.9] tracking-tight">
              {clinic.name}
            </span>
            <span className="mt-4 block font-semibold text-[clamp(1.75rem,3.6vw,2.75rem)] leading-none tracking-tight">
              {clinic.nameRest}
            </span>
          </h1>

          <p className="mt-12 max-w-md text-pretty text-xl leading-relaxed">{clinic.slogan}</p>
          <p className="mt-3 max-w-md text-pretty text-muted-foreground leading-relaxed">
            {clinic.summary}
          </p>

          <ul className="mt-10 flex max-w-lg flex-wrap gap-2.5">
            {categories.map((category) => (
              <li key={category.slug}>
                <Link
                  to="/catalogo"
                  search={{ categoria: [category.slug] }}
                  className="inline-flex h-9 items-center rounded-full bg-brand-beige/45 px-4 text-sm transition-colors duration-500 hover:bg-brand-beige dark:bg-accent dark:hover:bg-secondary"
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-12">
            <p className="font-medium text-brand-gold-dark text-sm dark:text-brand-gold-light">
              Ubicados en
            </p>
            <a
              href={mapsUrl(clinic)}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-start gap-2 text-pretty underline-offset-4 hover:underline"
            >
              <Icon name="location" className="mt-0.5 size-4 shrink-0 text-brand-gold" />
              {clinic.address}, {clinic.place}
            </a>
          </div>

          <div className="mt-12 flex flex-wrap gap-3">
            <PillLink href={bookingUrl(clinic)}>Reservar cita</PillLink>
            <Link to="/catalogo" className={pillClass('soft')}>
              Ver servicios
              <Icon name="arrowRight" className="size-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function HeroCarousel({ slides }: { slides: Array<HeroSlide> }) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || slides.length < 2) {
      return
    }

    const timer = window.setTimeout(
      () => setActive((index) => (index + 1) % slides.length),
      SLIDE_MS,
    )

    return () => window.clearTimeout(timer)
  }, [active, paused, slides.length])

  return (
    <div
      className="relative h-[55svh] w-full md:absolute md:inset-y-0 md:right-0 md:h-auto md:w-[58%]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="hero-fade absolute inset-0">
        {slides.map((slide, index) => (
          <ImageSlot
            key={slide.label}
            src={slide.image}
            alt={slide.label}
            tone={index % 2 === 0 ? 'beige' : 'blush'}
            priority={index === 0}
            className={cn(
              'absolute inset-0 size-full transition-[opacity,scale] duration-[2000ms] ease-in-out motion-reduce:transition-none',
              index === active ? 'scale-100 opacity-100' : 'scale-105 opacity-0',
            )}
          />
        ))}
      </div>

      <div className="absolute top-1/2 left-1/2 z-10 size-[clamp(9rem,17vw,15rem)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-background/70 p-3 shadow-[0_20px_60px_-30px] shadow-brand-gold/50 backdrop-blur-sm md:left-[22%]">
        <BrandLogo className="size-full object-contain" />
      </div>

      {slides.length > 1 ? (
        <div className="absolute right-8 bottom-8 z-10 hidden gap-2 md:flex">
          {slides.map((slide, index) => (
            <button
              key={slide.label}
              type="button"
              aria-label={`Ver foto ${index + 1}: ${slide.label}`}
              aria-current={index === active}
              onClick={() => setActive(index)}
              className={cn(
                'h-1.5 rounded-full transition-all duration-700',
                index === active
                  ? 'w-7 bg-brand-gold'
                  : 'w-1.5 bg-brand-beige-dark hover:bg-brand-gold-light',
              )}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}
