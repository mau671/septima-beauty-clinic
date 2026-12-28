import { useEffect, useState } from 'react'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { SUPPLY_VIEWS } from '@septima/shared'
import type { Supply, SupplyView } from '@septima/shared'
import { CircleAlertIcon, PlusIcon } from 'lucide-react'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import SuppliesTable from '#/components/console/SuppliesTable.tsx'
import SupplyDrawer from '#/components/console/SupplyDrawer.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { loadSupplies } from '#/lib/console.ts'
import type { SupplyQuery } from '#/lib/console.ts'

const SEARCH_DELAY_MS = 300

const VIEW_COPY: Record<SupplyView, { label: string; empty: string }> = {
  active: { label: 'Activos', empty: 'Todavía no hay insumos registrados.' },
  low: { label: 'Stock bajo', empty: 'Ningún insumo está en su stock mínimo.' },
  inactive: { label: 'Inactivos', empty: 'No hay insumos desactivados.' },
}

export const Route = createFileRoute('/console/supplies')({
  validateSearch: (search): SupplyQuery => {
    const page = Math.trunc(Number(search.page))

    return {
      q: search.q ? String(search.q) : undefined,
      view: SUPPLY_VIEWS.find((view) => view === search.view),
      page: page > 1 ? page : undefined,
    }
  },
  beforeLoad: ({ context }) => {
    if (!context.session?.permissions.includes('supply:read')) {
      throw redirect({ to: '/console' })
    }
  },
  loaderDeps: ({ search }) => search,
  head: () => ({ meta: [{ title: 'Insumos · Séptima Beauty Clinic' }] }),
  loader: async ({ deps }) => ({ result: await loadSupplies({ data: deps }) }),
  component: SuppliesPage,
})

function SuppliesPage() {
  const router = useRouter()
  const navigate = Route.useNavigate()
  const { session } = Route.useRouteContext()
  const { result } = Route.useLoaderData()
  const { q = '', view = 'active', page = 1 } = Route.useSearch()
  const [searchText, setSearchText] = useState(q)
  const [openSupply, setOpenSupply] = useState<Supply | 'new' | null>(null)
  const permissions = session?.permissions ?? []
  const editing = openSupply === 'new' ? null : openSupply
  const lowTotal = result.ok ? result.data.lowTotal : 0
  const viewItems = SUPPLY_VIEWS.map((value) => ({
    value,
    label: value === 'low' ? `${VIEW_COPY.low.label} (${lowTotal})` : VIEW_COPY[value].label,
  }))

  useEffect(() => {
    const nextQuery = searchText.trim()

    if (nextQuery === q) {
      return undefined
    }

    const timer = setTimeout(() => {
      void navigate({ replace: true, search: { q: nextQuery || undefined, view } })
    }, SEARCH_DELAY_MS)

    return () => clearTimeout(timer)
  }, [searchText, q, view, navigate])

  function handleChanged(supply: Supply, message: string) {
    // El panel sigue abierto con el dato nuevo, salvo al registrar un insumo.
    setOpenSupply(editing ? supply : null)
    toastManager.add({ title: message, type: 'success' })
    void router.invalidate()
  }

  return (
    <>
      <ConsoleHeader
        actions={
          permissions.includes('supply:create') ? (
            <Button
              className="border-brand-gold bg-brand-gold-light text-brand-ink hover:bg-brand-gold-light/80"
              onClick={() => setOpenSupply('new')}
            >
              <PlusIcon />
              Registrar insumo
            </Button>
          ) : null
        }
        crumbs={[
          { label: 'Séptima Beauty Clinic', to: '/' },
          { label: 'Consola', to: '/console' },
          { label: 'Insumos' },
        ]}
        description="Las existencias del centro, sus entradas y sus ajustes."
        title="Insumos"
      />

      <div className="flex flex-1 flex-col gap-4 px-4 pb-8">
        <div className="flex flex-wrap gap-2">
          <Input
            aria-label="Buscar insumos"
            className="sm:max-w-xs"
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Buscar por nombre o marca"
            type="search"
            value={searchText}
          />
          <Select
            items={viewItems}
            onValueChange={(value) => {
              void navigate({ search: { q: q || undefined, view: value ?? undefined } })
            }}
            value={view}
          >
            <SelectTrigger aria-label="Filtrar insumos" className="sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectPopup>
              {viewItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </div>

        {result.ok ? (
          <SuppliesTable
            emptyText={q ? 'Ningún insumo coincide con la búsqueda.' : VIEW_COPY[view].empty}
            onOpen={setOpenSupply}
            onPageChange={(next) => {
              void navigate({ search: { q: q || undefined, view, page: next } })
            }}
            page={page}
            suppliers={result.data.suppliers}
            supplies={result.data.supplies}
            total={result.data.total}
          />
        ) : (
          <Alert variant="error">
            <CircleAlertIcon />
            <AlertTitle>{errorCopy(result.error)}</AlertTitle>
          </Alert>
        )}
      </div>

      {openSupply ? (
        <SupplyDrawer
          canUpdate={permissions.includes('supply:update')}
          key={editing?.id ?? 'new'}
          onChanged={handleChanged}
          onClose={() => setOpenSupply(null)}
          suppliers={result.ok ? result.data.suppliers : []}
          supply={editing}
        />
      ) : null}
    </>
  )
}
