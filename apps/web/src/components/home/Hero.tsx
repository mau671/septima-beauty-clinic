import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Icon } from '#/components/Icon.tsx'
import { ImageSlot } from '#/components/ImageSlot.tsx'
import type { HeroSlide, RichTextValue } from '@septima/shared'
import RichTextView from '#/components/rich-text/RichTextView.tsx'
import { bookingUrl, mapsUrl, useClinic } from '#/lib/clinic.ts'
import { cn } from '#/lib/utils.ts'
import { PillLink, pillClass } from './PillLink'

const SLIDE_MS = 6500

export function Hero({
  slides,
  slogan,
  mission,
  vision,
}: {
  slides: Array<HeroSlide>
  slogan: RichTextValue
  mission: RichTextValue | null
  vision: RichTextValue | null
}) {
  const clinic = useClinic()

  return (
    <section className="relative isolate overflow-hidden md:min-h-[min(88svh,52rem)]">
      <HeroCarousel slides={slides} />

      <div className="relative mx-auto flex w-full max-w-6xl px-6 pt-4 pb-16 md:min-h-[min(88svh,52rem)] md:items-center md:pt-16 md:pb-24">
        <div className="max-w-xl md:w-1/2">
          <h1 className="font-display text-brand-ink-strong dark:text-foreground">
            <span className="block text-[clamp(4rem,10vw,8rem)] leading-[0.95] tracking-tight">
              {clinic.name}
            </span>
            <span className="mt-4 block text-[clamp(1.75rem,3.6vw,2.75rem)] leading-none tracking-tight">
              {clinic.nameRest}
            </span>
          </h1>

          {/* Una sola línea de posicionamiento: las categorías viven en el menú
              de la cabecera y el párrafo largo, en el pie. */}
          <RichTextView
            className="mt-10 max-w-lg text-pretty font-logo uppercase leading-relaxed tracking-[0.18em]"
            value={slogan}
          />

          {/* Sin título a la vista: la letra y el tamaño distinguen la misión de la visión. */}
          {mission ? (
            <section aria-label="Misión">
              <RichTextView
                className="mt-6 max-w-lg whitespace-pre-line text-pretty break-words font-display text-2xl text-brand-ink-strong leading-snug sm:text-[1.75rem] dark:text-foreground"
                value={mission}
              />
            </section>
          ) : null}
          {vision ? (
            <section aria-label="Visión">
              <RichTextView
                className="mt-6 max-w-md whitespace-pre-line text-pretty break-words border-brand-gold border-s-2 ps-5 text-base text-muted-foreground leading-relaxed"
                value={vision}
              />
            </section>
          ) : null}

          <div className="mt-10">
            <a
              href={mapsUrl(clinic)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-start gap-2 text-pretty underline-offset-4 hover:underline"
            >
              <Icon name="location" className="mt-0.5 size-4 shrink-0 text-brand-gold" />
              {clinic.address}, {clinic.place}
            </a>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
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
            key={slide.image ?? slide.label}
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

      {slides.length > 1 ? (
        <div className="absolute right-8 bottom-8 z-10 hidden gap-2 md:flex">
          {slides.map((slide, index) => (
            <button
              key={slide.image ?? slide.label}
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
