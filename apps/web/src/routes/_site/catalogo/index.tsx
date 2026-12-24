import { useMemo } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CatalogView, parseCatalogSearch } from '#/components/catalog/CatalogView.tsx'
import type { CatalogGroup } from '#/components/catalog/CatalogView.tsx'
import { loadCatalog } from '#/lib/session'

export const Route = createFileRoute('/_site/catalogo/')({
  // Solo da forma a la URL; las categorías válidas se filtran en el componente.
  validateSearch: (search: { categoria?: unknown; q?: unknown }) => parseCatalogSearch(search),
  loader: () => loadCatalog(),
  // Datos públicos que cambian poco: volver a la página no los pide otra vez.
  staleTime: 5 * 60_000,
  head: () => ({ meta: [{ title: 'Servicios y catálogo · Séptima Beauty Clinic' }] }),
  component: CatalogPage,
})

function CatalogPage() {
  const { catalog, categories } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  const groups = useMemo<Array<CatalogGroup>>(
    () => [
      { title: 'Servicios', categories: categories.services },
      { title: 'Productos', categories: categories.products },
    ],
    [categories],
  )

  return (
    <CatalogView
      title="Servicios y catálogo"
      intro="Sumá servicios y productos y descargá la cotización para tu cita."
      catalog={catalog}
      groups={groups}
      search={search}
      onSearch={(next) => void navigate({ search: next, replace: true })}
    />
  )
}
