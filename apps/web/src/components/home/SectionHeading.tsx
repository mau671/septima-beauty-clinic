export function SectionHeading({ id, title }: { id: string; title: string }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6">
      <h2
        id={id}
        className="font-display text-4xl text-brand-ink-strong tracking-tight sm:text-5xl dark:text-foreground"
      >
        {title}
      </h2>
    </div>
  )
}
