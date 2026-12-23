export function SectionHeading({
  id,
  title,
  description,
}: {
  id: string
  title: string
  description?: string
}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6">
      <h2
        id={id}
        className="font-heading font-semibold text-4xl text-brand-ink-strong tracking-tight sm:text-5xl dark:text-foreground"
      >
        {title}
      </h2>
      {description ? (
        <p className="mt-4 max-w-md text-pretty text-muted-foreground leading-relaxed">
          {description}
        </p>
      ) : null}
    </div>
  )
}
