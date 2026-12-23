import { cn } from '#/lib/utils.ts'

export default function BrandWordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'flex flex-col items-center font-logo text-brand-ink-strong leading-none dark:text-foreground',
        className,
      )}
    >
      <span className="pl-[0.32em] font-light text-[1.45rem] tracking-[0.32em]">SÉPTIMA</span>
      <span className="mt-1 pl-[0.42em] font-semibold text-[0.55rem] tracking-[0.42em]">
        BEAUTY CLINIC
      </span>
    </span>
  )
}
