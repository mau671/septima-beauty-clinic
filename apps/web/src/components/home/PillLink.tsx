import { isExternal } from '#/lib/clinic.ts'
import { cn } from '#/lib/utils.ts'

export function pillClass(variant: 'solid' | 'soft' = 'solid', className?: string): string {
  return cn(
    'inline-flex h-12 items-center justify-center gap-2 rounded-full px-7 font-medium text-sm transition-all duration-500 ease-out',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold',
    variant === 'solid'
      ? 'bg-brand-gold-light text-brand-ink-strong shadow-[0_8px_24px_-12px] shadow-brand-gold/60 hover:-translate-y-0.5 hover:bg-brand-beige'
      : 'bg-background/60 text-brand-gold-dark ring-1 ring-brand-beige-dark/70 hover:bg-brand-beige/40 dark:text-brand-gold-light',
    className,
  )
}

export function PillLink({
  href,
  variant = 'solid',
  className,
  children,
}: {
  href: string
  variant?: 'solid' | 'soft'
  className?: string
  children: React.ReactNode
}) {
  return (
    <a
      href={href}
      {...(isExternal(href) ? { target: '_blank', rel: 'noreferrer' } : {})}
      className={pillClass(variant, className)}
    >
      {children}
    </a>
  )
}
