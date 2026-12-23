import { useSyncExternalStore } from 'react'
import { Icon } from '#/components/Icon.tsx'
import { Reveal } from '#/components/Reveal.tsx'
import type { OpeningHours } from '@septima/shared'
import {
  DAY_NAMES,
  TIME_ZONE,
  bookingUrl,
  formatTime,
  hoursSummary,
  mapsEmbedUrl,
  mapsUrl,
  toHour,
  useClinic,
} from '#/lib/clinic.ts'
import { cn } from '#/lib/utils.ts'
import { PillLink } from './PillLink'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const clockFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  weekday: 'short',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
})

// Hora decimal en Costa Rica, sin importar la zona de quien mira.
function clinicNow(): { day: number; hour: number } {
  const parts = clockFormatter.formatToParts(new Date())
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '0'

  return {
    day: WEEKDAYS.indexOf(value('weekday')),
    hour: Number(value('hour')) + Number(value('minute')) / 60,
  }
}

// Texto y no objeto para que useSyncExternalStore lo pueda comparar.
function openingStatus(hours: ReadonlyArray<OpeningHours>): string {
  const { day, hour } = clinicNow()
  const today = hours.find((entry) => entry.day === day)

  if (today && hour >= toHour(today.opens) && hour < toHour(today.closes)) {
    return `open|Abierto ahora · cierra a las ${formatTime(today.closes)}`
  }

  for (let offset = 0; offset < 7; offset += 1) {
    const index = (day + offset) % 7
    const next = hours.find((entry) => entry.day === index)

    if (next && (offset > 0 || hour < toHour(next.opens))) {
      const when =
        offset === 0 ? 'hoy' : offset === 1 ? 'mañana' : `el ${DAY_NAMES[index]?.toLowerCase()}`

      return `closed|Cerrado · abre ${when} a las ${formatTime(next.opens)}`
    }
  }

  return 'closed|Cerrado'
}

function subscribeMinute(callback: () => void): () => void {
  const timer = window.setInterval(callback, 60_000)

  return () => window.clearInterval(timer)
}

export function Visit() {
  const clinic = useClinic()
  const status = useSyncExternalStore(
    subscribeMinute,
    () => openingStatus(clinic.hours),
    () => null,
  )
  const [state, message] = status ? status.split('|') : [null, null]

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
            className="font-heading font-semibold text-4xl text-brand-ink-strong tracking-tight sm:text-5xl dark:text-foreground"
          >
            Visitanos
          </h2>

          <p className="mt-8 font-medium text-brand-gold-dark text-sm dark:text-brand-gold-light">
            Ubicados en
          </p>
          <p className="mt-1 font-semibold text-2xl tracking-tight">{clinic.place}</p>
          <p className="mt-1 text-muted-foreground">{clinic.address}</p>

          {message ? (
            <p
              className={cn(
                'mt-8 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm',
                state === 'open'
                  ? 'bg-brand-gold-light text-brand-ink-strong'
                  : 'bg-brand-beige/60 dark:bg-accent',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'size-2 rounded-full',
                  state === 'open' ? 'bg-brand-gold' : 'bg-brand-beige-dark',
                )}
              />
              {message}
            </p>
          ) : null}

          <dl className="mt-8 max-w-sm space-y-3">
            {hoursSummary(clinic.hours).map((row) => (
              <div key={row.days} className="flex items-baseline justify-between gap-6">
                <dt className="text-muted-foreground">{row.days}</dt>
                <dd className="font-medium tabular-nums">{row.time}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 max-w-sm text-muted-foreground text-sm">{clinic.hoursNote}</p>

          <div className="mt-10 flex flex-wrap gap-3">
            {/* Sin WhatsApp llevaría a esta misma sección. */}
            {clinic.whatsapp ? <PillLink href={bookingUrl(clinic)}>Reservar cita</PillLink> : null}
            <PillLink href={mapsUrl(clinic)} variant="soft">
              <Icon name="location" className="size-4" />
              Cómo llegar
            </PillLink>
          </div>

          <a
            href={clinic.instagram}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-flex items-center gap-1.5 text-muted-foreground text-sm underline-offset-4 hover:text-foreground hover:underline"
          >
            <Icon name="instagram" className="size-4" />
            {clinic.instagramHandle}
          </a>
        </Reveal>

        <Reveal delay={150} className="order-1 md:order-2">
          <div className="map-fade relative aspect-square w-full overflow-hidden rounded-[3rem]">
            <iframe
              title={`Mapa de ${clinic.name} ${clinic.nameRest}`}
              src={mapsEmbedUrl(clinic)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="absolute -top-[20%] -left-[45%] h-[140%] w-[190%] max-w-none border-0 grayscale-[40%] sepia-[15%]"
            />
          </div>
        </Reveal>
      </div>
    </section>
  )
}
