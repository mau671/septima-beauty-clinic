import { Icon } from '#/components/Icon.tsx'
import { useScrollTrack } from '#/hooks/use-scroll-track.ts'
import { cn } from '#/lib/utils.ts'

export function EdgeCarousel<T>({
  label,
  items,
  getKey,
  itemClassName,
  renderItem,
}: {
  label: string
  items: Array<T>
  getKey: (item: T, index: number) => string
  itemClassName: string
  renderItem: (item: T, index: number) => React.ReactNode
}) {
  // Tres copias para el loop; solo la del medio es accesible.
  const loop = items.length > 1 ? items.length : 0
  const copies = loop ? [0, 1, 2] : [1]
  const track = useScrollTrack<HTMLUListElement>({ loop })

  return (
    <div className="relative">
      {/* El riel recorta a la altura de su padding vertical: con 24 px la sombra
          de las tarjetas se cortaba en seco abajo. Con 40 px se desvanece
          dentro. */}
      <ul
        ref={track.ref}
        aria-label={label}
        className="edge-track scrollbar-none flex snap-x snap-mandatory gap-6 overflow-x-auto py-10"
      >
        {copies.map((copy) => {
          // Las copias que tocan el riel quedan activas; las demás van `inert`
          // para no repetir enlaces. Si solo la del medio lo estuviera, al
          // llegar al borde el vecino visible quedaría sin clic ni cursor.
          const interactive = !loop || track.visible.includes(copy)

          return items.map((item, index) => (
            <li
              key={`${copy}-${getKey(item, index)}`}
              aria-hidden={interactive ? undefined : true}
              inert={!interactive}
              className={cn('edge-item shrink-0 snap-start', itemClassName)}
            >
              {renderItem(item, index)}
            </li>
          ))
        })}
      </ul>

      <SideArrow
        side="left"
        label={`${label}: anterior`}
        hidden={!track.canPrevious}
        onClick={() => track.scrollByItem(-1)}
      />
      <SideArrow
        side="right"
        label={`${label}: siguiente`}
        hidden={!track.canNext}
        onClick={() => track.scrollByItem(1)}
      />

      {items.length > 1 ? (
        <div className="mt-4 flex justify-center gap-2">
          {items.map((item, index) => (
            <button
              key={getKey(item, index)}
              type="button"
              aria-label={`${label}: ir al ${index + 1} de ${items.length}`}
              aria-current={index === track.index}
              onClick={() => track.scrollToItem(index)}
              className={cn(
                'h-1.5 rounded-full transition-all duration-700',
                index === track.index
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

function SideArrow({
  side,
  label,
  hidden,
  onClick,
}: {
  side: 'left' | 'right'
  label: string
  hidden: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={hidden}
      onClick={onClick}
      className={cn(
        'absolute top-1/2 z-10 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-brand-gold-dark shadow-[0_10px_30px_-12px] shadow-brand-gold/40 transition-all duration-500 hover:scale-105 hover:bg-brand-gold-light disabled:pointer-events-none disabled:opacity-0 md:flex dark:text-brand-gold-light dark:hover:text-brand-ink-strong',
        side === 'left'
          ? 'left-[max(1rem,calc((100%-72rem)/2-3.5rem))]'
          : 'right-[max(1rem,calc((100%-72rem)/2-3.5rem))]',
      )}
    >
      <Icon name={side === 'left' ? 'arrowLeft' : 'arrowRight'} className="size-5" />
    </button>
  )
}
