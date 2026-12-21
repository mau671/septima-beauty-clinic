import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { CatalogItem, Category } from '@septima/shared'
import { Icon } from '#/components/Icon.tsx'
import { ImageSlot } from '#/components/ImageSlot.tsx'
import { QuoteSheet } from '#/components/catalog/QuoteSheet.tsx'
import { useQuote } from '#/components/catalog/quote.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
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
      <h1 className="font-heading font-semibold text-5xl text-brand-ink-strong tracking-tight sm:text-6xl dark:text-foreground">
        {title}
      </h1>
      <p className="mt-4 max-w-xl text-pretty text-muted-foreground">{intro}</p>

      <div className="mt-12 grid gap-10 md:grid-cols-[15rem_1fr] md:gap-12">
        <aside className="md:sticky md:top-24 md:self-start">
          <QuoteSheet />

          <label htmlFor="catalog-search" className="sr-only">
            Buscar
          </label>
          <div className="relative mt-6">
            <Icon
              name="search"
              className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="catalog-search"
              type="search"
              placeholder="Buscar"
              // Controlado por la URL para que "Limpiar filtros" lo vacíe.
              value={search.q ?? ''}
              className="*:data-[slot=input]:pl-9"
              onChange={(event) =>
                onSearch({ ...search, q: event.currentTarget.value || undefined })
              }
            />
          </div>

          {selected.length > 0 || search.q ? (
            <section aria-label="Filtros activos" className="mt-6">
              <div className="flex flex-wrap gap-2">
                {selected.map((slug) => {
                  const category = categories.find((entry) => entry.slug === slug)

                  return category ? (
                    <FilterChip
                      key={slug}
                      label={category.name}
                      search={{ ...search, categoria: toggleSlug(search.categoria, slug) }}
                    />
                  ) : null
                })}
                {search.q ? (
                  <FilterChip label={`“${search.q}”`} search={{ ...search, q: undefined }} />
                ) : null}
              </div>
              <Link
                to="."
                search={{}}
                className="mt-3 inline-flex items-center gap-1.5 px-1 text-muted-foreground text-sm underline-offset-4 hover:text-foreground hover:underline"
              >
                <Icon name="close" className="size-3.5" />
                Limpiar filtros
              </Link>
            </section>
          ) : null}

          {groups.map((group) => (
            <nav key={group.title} aria-label={group.title} className="mt-8">
              <h2 className="px-3 font-medium text-brand-gold-dark text-xs uppercase tracking-widest dark:text-brand-gold-light">
                {group.title}
              </h2>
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
                        <span className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={cn(
                              'size-2 rounded-full transition-colors',
                              active ? 'bg-brand-gold' : 'bg-brand-beige-dark/60',
                            )}
                          />
                          {category.name}
                        </span>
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
        </aside>

        <div className="min-w-0">
          <p className="text-right text-muted-foreground text-sm" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? 'resultado' : 'resultados'}
          </p>

          {filtered.length === 0 ? (
            <p className="mt-10 max-w-sm text-pretty text-muted-foreground">
              No hay nada con ese filtro. Probá con otra categoría o borrá la búsqueda.
            </p>
          ) : (
            <CatalogList
              key={`${selected.join(',')}|${search.q ?? ''}`}
              items={filtered}
              categories={categories}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function CatalogList({
  items,
  categories,
}: {
  items: Array<CatalogItem>
  categories: ReadonlyArray<Category>
}) {
  const [shown, setShown] = useState(CARDS_PER_LOAD)
  const scroller = useRef<HTMLDivElement>(null)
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
      { root: scroller.current, rootMargin: '0px 0px 400px 0px' },
    )
    observer.observe(target)

    return () => observer.disconnect()
  }, [hasMore])

  return (
    <div
      ref={scroller}
      className="scrollbar-none mt-4 max-h-[calc(100svh-9rem)] overflow-y-auto overscroll-contain rounded-3xl"
    >
      <ul className="space-y-4 py-2">
        {items.slice(0, shown).map((item, index) => (
          <CatalogCard
            key={item.id}
            item={item}
            categories={categories}
            tone={index % 2 === 0 ? 'beige' : 'blush'}
          />
        ))}
        {hasMore ? (
          <li ref={sentinel} className="py-6 text-center text-muted-foreground text-sm">
            Cargando más…
          </li>
        ) : null}
      </ul>
    </div>
  )
}

function FilterChip({ label, search }: { label: string; search: CatalogSearch }) {
  return (
    <Link
      to="."
      search={search}
      aria-label={`Quitar filtro ${label}`}
      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-gold-light/70 pr-2.5 pl-3.5 text-brand-ink-strong text-sm transition-colors hover:bg-brand-beige"
    >
      {label}
      <Icon name="close" className="size-3.5" />
    </Link>
  )
}

function CatalogCard({
  item,
  categories,
  tone,
}: {
  item: CatalogItem
  categories: ReadonlyArray<Category>
  tone: 'beige' | 'blush'
}) {
  const quote = useQuote()
  const added = quote.has(item.id)
  const category = categories.find((entry) => entry.slug === item.category)

  return (
    <li className="flex flex-wrap gap-4 rounded-3xl border p-4 transition-colors hover:bg-muted sm:flex-nowrap sm:gap-5">
      <ImageSlot
        src={item.image}
        alt={item.name}
        tone={tone}
        className="aspect-square w-20 shrink-0 self-start rounded-2xl sm:w-32"
      />

      {/* En móvil se disuelve: el precio y el botón bajan a su propia fila. */}
      <div className="contents sm:flex sm:min-w-0 sm:flex-1 sm:gap-6">
        <div className="min-w-0 flex-1">
          {category ? <p className="text-muted-foreground text-xs">{category.name}</p> : null}
          <h3 className="font-semibold text-lg tracking-tight">{item.name}</h3>
          {item.description ? (
            <p className="mt-1 text-pretty text-muted-foreground text-sm">{item.description}</p>
          ) : null}
          {item.benefit ? (
            <p className="mt-2 flex items-start gap-1.5 text-sm">
              <Icon name="star" className="mt-0.5 size-3.5 shrink-0 text-brand-gold" />
              {item.benefit}
            </p>
          ) : null}
        </div>

        <div className="flex w-full shrink-0 items-end justify-between gap-3 sm:w-40 sm:flex-col">
          <div className="sm:text-right">
            <p className="font-medium tabular-nums">{formatPrice(item.price)}</p>
            {item.durationMinutes ? (
              <p className="mt-0.5 inline-flex items-center gap-1 text-muted-foreground text-xs">
                <Icon name="clock" className="size-3.5" />
                {formatDuration(item.durationMinutes)}
              </p>
            ) : null}
          </div>
          <Button
            variant={added ? 'secondary' : 'outline'}
            className="rounded-full"
            aria-pressed={added}
            onClick={() => (added ? quote.remove(item.id) : quote.add(item))}
          >
            {added ? 'Agregado' : 'Cotizar'}
          </Button>
        </div>
      </div>
    </li>
  )
}
