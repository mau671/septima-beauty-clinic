import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { CatalogItem, Category } from '@septima/shared'
import { Icon } from '#/components/Icon.tsx'
import { ImageSlot } from '#/components/ImageSlot.tsx'
import { QuoteDrawer } from '#/components/catalog/QuoteDrawer.tsx'
import { useQuote } from '#/components/catalog/quote.tsx'
import { Button } from '#/components/ui/button.tsx'
import { InputGroup, InputGroupAddon, InputGroupInput } from '#/components/ui/input-group.tsx'
import { formatDuration, formatPrice } from '#/lib/format.ts'
import { cn } from '#/lib/utils.ts'

const CARDS_PER_LOAD = 25

export interface CatalogGroup {
  title: string
  categories: ReadonlyArray<Category>
}

export interface CatalogSearch {
  categoria?: Array<string>
  q?: string
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

// Acepta `?categoria=x` o una lista; los slugs que no existen se ignoran en la vista.
export function parseCatalogSearch(search: { categoria?: unknown; q?: unknown }): CatalogSearch {
  const raw: Array<unknown> = Array.isArray(search.categoria)
    ? search.categoria
    : [search.categoria]
  const categoria = raw.filter((value): value is string => typeof value === 'string')

  return {
    categoria: categoria.length > 0 ? [...new Set(categoria)] : undefined,
    q: typeof search.q === 'string' && search.q.trim() ? search.q : undefined,
  }
}

function toggleSlug(list: Array<string> | undefined, slug: string): Array<string> | undefined {
  const current = list ?? []
  const next = current.includes(slug)
    ? current.filter((entry) => entry !== slug)
    : [...current, slug]

  return next.length > 0 ? next : undefined
}

export function CatalogView({
  title,
  intro,
  catalog,
  groups,
  search,
  onSearch,
}: {
  title: string
  intro: string
  catalog: Array<CatalogItem>
  groups: ReadonlyArray<CatalogGroup>
  search: CatalogSearch
  onSearch: (next: CatalogSearch) => void
}) {
  // En pantallas angostas las categorías van plegadas: si no, la lista queda
  // tres pantallas abajo de tanto filtro.
  const [filtersOpen, setFiltersOpen] = useState(false)
  const categories = useMemo(() => groups.flatMap((group) => group.categories), [groups])
  const selected = useMemo(
    () =>
      (search.categoria ?? []).filter((slug) =>
        categories.some((category) => category.slug === slug),
      ),
    [categories, search.categoria],
  )

  const filtered = useMemo(() => {
    const query = search.q ? normalize(search.q) : null
    const chosen = selected

    return catalog.filter(
      (item) =>
        (chosen.length === 0 || (item.category !== null && chosen.includes(item.category))) &&
        (!query ||
          normalize(`${item.name} ${item.description ?? ''} ${item.benefit ?? ''}`).includes(
            query,
          )),
    )
  }, [catalog, selected, search.q])

  const countByCategory = useMemo(() => {
    const result = new Map<string, number>()

    for (const item of catalog) {
      if (item.category) {
        result.set(item.category, (result.get(item.category) ?? 0) + 1)
      }
    }

    return result
  }, [catalog])

  return (
    <div className="mx-auto w-full max-w-6xl px-6 pt-12 pb-16 print:hidden">
      <h1 className="font-display text-5xl text-brand-ink-strong tracking-tight sm:text-6xl dark:text-foreground">
        {title}
      </h1>
      <p className="mt-4 max-w-xl text-pretty text-muted-foreground">{intro}</p>

      <div className="mt-12 grid gap-10 md:grid-cols-[15rem_1fr] md:gap-12">
        <aside className="md:sticky md:top-24 md:self-start">
          <QuoteDrawer />

          <label htmlFor="catalog-search" className="sr-only">
            Buscar
          </label>
          {/* InputGroup de coss: el icono y la X van como addons del campo. */}
          <InputGroup className="mt-6">
            <InputGroupInput
              id="catalog-search"
              type="search"
              placeholder="Buscar"
              // Controlado por la URL: el buscador se puede compartir.
              value={search.q ?? ''}
              className="[&::-webkit-search-cancel-button]:appearance-none"
              onChange={(event) =>
                onSearch({ ...search, q: event.currentTarget.value || undefined })
              }
            />
            <InputGroupAddon>
              <Icon name="search" aria-hidden="true" className="size-4" />
            </InputGroupAddon>
            {search.q ? (
              <InputGroupAddon align="inline-end">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Borrar búsqueda"
                  onClick={() => onSearch({ ...search, q: undefined })}
                >
                  <Icon name="close" aria-hidden="true" />
                </Button>
              </InputGroupAddon>
            ) : null}
          </InputGroup>

          <button
            type="button"
            aria-controls="catalog-categories"
            aria-expanded={filtersOpen}
            className="mt-5 flex w-full items-center justify-between rounded-lg px-3 py-1.5 font-medium text-sm md:hidden"
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            Categorías
            <Icon
              name="arrowDown"
              className={cn(
                'size-4 text-muted-foreground transition-transform duration-300 motion-reduce:transition-none',
                filtersOpen && 'rotate-180',
              )}
            />
          </button>

          <div id="catalog-categories" className={cn(filtersOpen ? 'block' : 'hidden md:block')}>
            {groups.map((group) => (
              <nav key={group.title} aria-label={group.title} className="mt-8">
                <h2 className="px-3 pb-1 font-medium text-foreground text-sm">{group.title}</h2>
                <ul className="mt-2 space-y-1">
                  {group.categories.map((category) => {
                    const active = selected.includes(category.slug)

                    return (
                      <li key={category.slug}>
                        <Link
                          to="."
                          search={{
                            ...search,
                            categoria: toggleSlug(search.categoria, category.slug),
                          }}
                          aria-pressed={active}
                          className={cn(
                            'flex items-center justify-between rounded-lg px-3 py-1.5 text-sm transition-colors',
                            active
                              ? 'bg-accent font-medium text-foreground'
                              : 'text-muted-foreground hover:text-foreground',
                          )}
                        >
                          <span className="truncate">{category.name}</span>
                          <span className="text-muted-foreground text-xs tabular-nums">
                            {countByCategory.get(category.slug) ?? 0}
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </nav>
            ))}
          </div>
        </aside>

        <div className="min-w-0">
          {filtered.length === catalog.length ? null : (
            <p className="text-right text-muted-foreground text-sm tabular-nums" aria-live="polite">
              {filtered.length} de {catalog.length}
            </p>
          )}

          {filtered.length === 0 ? (
            <p className="mt-8 max-w-sm text-pretty text-muted-foreground">
              {search.q ? `No hay nada con “${search.q}”.` : 'No hay nada en esa categoría.'}
            </p>
          ) : (
            <CatalogList key={`${selected.join(',')}|${search.q ?? ''}`} items={filtered} />
          )}
        </div>
      </div>
    </div>
  )
}

function CatalogList({ items }: { items: Array<CatalogItem> }) {
  const [shown, setShown] = useState(CARDS_PER_LOAD)
  const sentinel = useRef<HTMLLIElement>(null)
  const hasMore = shown < items.length

  useEffect(() => {
    const target = sentinel.current

    if (!target || !hasMore) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown((count) => count + CARDS_PER_LOAD)
        }
      },
      { rootMargin: '0px 0px 400px 0px' },
    )
    observer.observe(target)

    return () => observer.disconnect()
  }, [hasMore])

  return (
    <ul className="mt-3 divide-y divide-border/70 border-border/70 border-t">
      {items.slice(0, shown).map((item, index) => (
        <CatalogRow key={item.id} item={item} tone={index % 2 === 0 ? 'beige' : 'blush'} />
      ))}
      {hasMore ? (
        <li ref={sentinel} className="py-6 text-center text-muted-foreground text-sm">
          Cargando más…
        </li>
      ) : null}
    </ul>
  )
}

function CatalogRow({ item, tone }: { item: CatalogItem; tone: 'beige' | 'blush' }) {
  const quote = useQuote()
  const line = quote.lines.find((entry) => entry.id === item.id)
  const quantity = line?.quantity ?? 0
  // Los productos que el administrador deja pedir de a varios muestran contador.
  const many = item.maxQuantity > 1

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 transition-colors hover:bg-muted/40">
      <ImageSlot
        src={item.image}
        alt={item.name}
        tone={tone}
        className="size-16 shrink-0 rounded-2xl sm:size-20"
      />

      <div className="min-w-0 flex-1">
        <h3 className="font-medium tracking-tight">{item.name}</h3>
        {item.description ? (
          <p className="mt-0.5 text-pretty text-muted-foreground text-sm">{item.description}</p>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2">
        {item.price === null ? null : (
          <p className="font-medium tabular-nums">{formatPrice(item.price)}</p>
        )}

        {item.durationMinutes ? (
          <p className="inline-flex items-center gap-1 text-muted-foreground text-sm tabular-nums">
            <Icon name="clock" className="size-3.5" />
            {formatDuration(item.durationMinutes)}
          </p>
        ) : null}

        {quantity > 0 && many ? (
          <div className="flex items-center gap-1 rounded-full border bg-popover pr-1 pl-1">
            <Button
              size="icon-sm"
              variant="ghost"
              className="rounded-full"
              aria-label={`Quitar uno de ${item.name}`}
              onClick={() => quote.setQuantity(item.id, quantity - 1)}
            >
              <Icon name="minus" />
            </Button>
            <span className="w-4 text-center text-sm tabular-nums">{quantity}</span>
            <Button
              size="icon-sm"
              variant="ghost"
              className="rounded-full"
              aria-label={`Agregar uno de ${item.name}`}
              disabled={quantity >= item.maxQuantity}
              onClick={() => quote.setQuantity(item.id, quantity + 1)}
            >
              <Icon name="add" />
            </Button>
          </div>
        ) : (
          <Button
            size="icon"
            variant={quantity > 0 ? 'secondary' : 'outline'}
            className="rounded-full"
            aria-pressed={quantity > 0}
            aria-label={quantity > 0 ? `Quitar ${item.name}` : `Agregar ${item.name}`}
            onClick={() => (quantity > 0 ? quote.remove(item.id) : quote.add(item))}
          >
            <Icon name={quantity > 0 ? 'minus' : 'add'} />
          </Button>
        )}
      </div>
    </li>
  )
}
