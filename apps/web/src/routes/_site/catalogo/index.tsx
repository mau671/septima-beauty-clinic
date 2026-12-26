import { useMemo } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CatalogView, parseCatalogSearch } from '#/components/catalog/CatalogView.tsx'
import type { CatalogGroup } from '#/components/catalog/CatalogView.tsx'
import { loadCatalog } from '#/lib/session'

export const Route = createFileRoute('/_site/catalogo/')({
  // Solo da forma a la URL; las categorías válidas se filtran en el componente.
  validateSearch: (search: { categoria?: unknown; q?: unknown }) => parseCatalogSearch(search),
  loader: () => loadCatalog(),
  // El catálogo puede cambiar desde el panel, así que se vuelve a consultar.
  staleTime: 0,
  head: () => ({ meta: [{ title: 'Servicios y catálogo · Séptima Beauty Clinic' }] }),
  component: CatalogPage,
})

function CatalogPage() {
  const { catalog, categories, servicesUnavailable } = Route.useLoaderData()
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
    <>
      {servicesUnavailable ? (
        <p role="status" className="px-4 py-3 text-center text-muted-foreground text-sm">
          No pudimos cargar los servicios. Vuelve a intentar en un momento.
        </p>
      ) : null}
      <CatalogView
        title="Servicios y catálogo"
        intro="Sumá servicios y productos y descargá la cotización para tu cita."
        catalog={catalog}
        groups={groups}
        search={search}
        onSearch={(next) => void navigate({ search: next, replace: true })}
      />
    </>
  )
}
