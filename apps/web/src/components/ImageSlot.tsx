import { cn } from '#/lib/utils.ts'

export function ImageSlot({
  src,
  alt,
  label,
  tone = 'beige',
  priority = false,
  className,
}: {
  src: string | null
  alt: string
  label?: string
  tone?: 'beige' | 'blush'
  priority?: boolean
  className?: string
}) {
  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        className={cn('object-cover', className)}
      />
    )
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className={cn(
        'flex items-end p-4 text-brand-ink/60 text-xs',
        tone === 'blush' ? 'bg-brand-blush dark:bg-brand-blush/25' : 'bg-brand-beige-dark/60',
        className,
      )}
    >
      {label}
    </div>
  )
}
