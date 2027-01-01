import { InstagramIcon } from '#/components/ui/svgs/instagramIcon.tsx'
import { WhatsappIcon } from '#/components/ui/svgs/whatsappIcon.tsx'
import { Icon } from '#/components/Icon.tsx'
import { Reveal } from '#/components/Reveal.tsx'
import { isExternal, useClinic } from '#/lib/clinic.ts'
import { cn } from '#/lib/utils.ts'
import { SectionHeading } from './SectionHeading'

type Channel = {
  label: string
  value: string
  href: string | null
  mark: 'instagram' | 'mail' | 'whatsapp'
}

const CARD_CLASS =
  'flex h-full items-center gap-3 rounded-[1.5rem] bg-background/90 p-4 shadow-[0_20px_50px_-34px] shadow-brand-ink/30 dark:bg-card'

const MARKS = {
  instagram: InstagramIcon,
  whatsapp: WhatsappIcon,
} as const

// El número viaja en dígitos con código de país; se muestra agrupado.
function formatPhone(digits: string): string {
  return digits.length === 11 && digits.startsWith('506')
    ? `+506 ${digits.slice(3, 7)} ${digits.slice(7)}`
    : `+${digits}`
}

/**
 * Los canales de contacto en un solo lugar. Antes el enlace de Instagram vivía
 * al final de Visitanos, donde no era ni dirección ni horario. Cada fila lleva
 * la marca y el dato: la marca ya dice de qué canal se trata, así que el nombre
 * solo va en el `aria-label`. Las marcas de cada red salen del registro de svgl
 * y el correo usa el juego de iconos de la interfaz, que es el único que
 * no es una marca.
 */
export function Contact() {
  const clinic = useClinic()
  const channels: Array<Channel> = []

  if (clinic.whatsapp) {
    channels.push({
      label: 'WhatsApp',
      value: formatPhone(clinic.whatsapp),
      href: `https://wa.me/${clinic.whatsapp}`,
      mark: 'whatsapp',
    })
  }

  channels.push({
    label: 'Correo',
    value: clinic.email ?? 'Correo pendiente',
    href: clinic.email && `mailto:${clinic.email}`,
    mark: 'mail',
  })

  if (clinic.instagram) {
    channels.push({
      label: 'Instagram',
      value: clinic.instagramHandle ?? 'Instagram',
      href: clinic.instagram,
      mark: 'instagram',
    })
  }

  return (
    <section id="contacto" aria-labelledby="contacto-title" className="scroll-mt-20 py-16 md:py-28">
      <Reveal>
        <SectionHeading id="contacto-title" title="Contacto" />

        <div className="mx-auto mt-8 w-full max-w-6xl px-6">
          <ul className="grid list-none gap-4 p-0 sm:grid-cols-2">
            {channels.map((channel) => (
              <li key={channel.label}>
                {channel.href ? (
                  <a
                    href={channel.href}
                    aria-label={`${channel.label}: ${channel.value}`}
                    {...(isExternal(channel.href) ? { target: '_blank', rel: 'noreferrer' } : {})}
                    className={cn(
                      CARD_CLASS,
                      'transition-colors duration-300 hover:bg-brand-beige/30 dark:hover:bg-accent',
                    )}
                  >
                    <ChannelMark mark={channel.mark} />
                    <span className="truncate font-medium">{channel.value}</span>
                  </a>
                ) : (
                  <div className={CARD_CLASS}>
                    <ChannelMark mark={channel.mark} />
                    <span className="text-muted-foreground">{channel.value}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </Reveal>
    </section>
  )
}

function ChannelMark({ mark }: { mark: Channel['mark'] }) {
  if (mark === 'mail') {
    return (
      <Icon
        className="size-5 shrink-0 text-brand-gold-dark dark:text-brand-gold-light"
        name="mail"
      />
    )
  }

  const Mark = MARKS[mark]

  return <Mark aria-hidden="true" className="size-5 shrink-0" />
}
