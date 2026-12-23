import { ImageSlot } from '#/components/ImageSlot.tsx'
import { Reveal } from '#/components/Reveal.tsx'
import type { Owner as OwnerData } from '@septima/shared'

export function Owner({ owner }: { owner: OwnerData }) {
  const { yearsOfExperience, credentials } = owner
  const firstName = owner.name.split(' ')[0]

  return (
    <section id="nosotros" aria-labelledby="nosotros-title" className="scroll-mt-20 py-16 md:py-32">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-6 md:grid-cols-[1fr_1.15fr] md:gap-20">
        <Reveal className="relative mx-auto w-[calc(100%-1.5rem)] max-w-sm">
          <div
            aria-hidden="true"
            className="absolute -inset-3 rounded-full bg-[image:var(--brand-gold-gradient)] opacity-90"
          />
          <div aria-hidden="true" className="absolute -inset-2.5 rounded-full bg-background" />
          <ImageSlot
            src={owner.photo}
            alt={`Foto de ${owner.name}`}
            className="relative aspect-square w-full rounded-full"
          />
          {yearsOfExperience ? (
            <div className="absolute -right-2 bottom-6 flex size-28 flex-col items-center justify-center rounded-full bg-brand-gold-light text-brand-ink-strong shadow-[0_16px_40px_-20px] shadow-brand-gold/70">
              <span className="font-semibold text-3xl leading-none tracking-tight">
                {yearsOfExperience}+
              </span>
              <span className="mt-1 text-center text-[0.7rem] leading-tight">
                años de
                <br />
                experiencia
              </span>
            </div>
          ) : null}
        </Reveal>

        <Reveal delay={150}>
          <h2
            id="nosotros-title"
            className="font-heading font-semibold text-4xl text-brand-ink-strong tracking-tight sm:text-5xl dark:text-foreground"
          >
            Conocé a {firstName}
          </h2>
          <p className="mt-3 font-medium text-brand-gold-dark text-sm dark:text-brand-gold-light">
            {owner.name} · {owner.role}
          </p>
          <p className="mt-8 max-w-lg text-pretty text-xl leading-relaxed">{owner.bio}</p>

          {credentials.length > 0 ? (
            <ul className="mt-10 flex max-w-lg flex-wrap gap-2.5">
              {credentials.map((credential) => (
                <li
                  key={credential}
                  className="rounded-full bg-brand-blush/70 px-4 py-2 text-sm dark:bg-accent"
                >
                  {credential}
                </li>
              ))}
            </ul>
          ) : null}
        </Reveal>
      </div>
    </section>
  )
}
