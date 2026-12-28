import { useEffect, useState } from 'react'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { CONTENT_STATUS, SERVICE_ADMIN_PERMISSIONS } from '@septima/shared'
import type { Service, ServiceCreate } from '@septima/shared'
import { PlusIcon } from 'lucide-react'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import ConfirmDialog from '#/components/console/ConfirmDialog.tsx'
import ServiceDrawer, { SERVICE_STATUS_LABELS } from '#/components/console/ServiceDrawer.tsx'
import { TableHeadCell, TableHeadRow, TableRangeFooter } from '#/components/console/TableChrome.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Badge } from '#/components/ui/badge.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Frame } from '#/components/ui/frame.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { Table, TableBody, TableCell, TableRow } from '#/components/ui/table.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import {
  archiveService,
  loadServiceCategories,
  loadServiceProfessionals,
  loadServices,
  saveService,
} from '#/lib/console.ts'
import type { ServiceQuery } from '#/lib/console.ts'
import { errorCopy } from '#/lib/console-copy.ts'
import { formatDuration, formatPrice } from '#/lib/format.ts'

const PAGE_SIZE = 10
const COLUMNS = ['Servicio', 'Categoría', 'Precio', 'Duración', 'Estado']
const STATUS_ITEMS = [
  { value: 'all', label: 'Todos los estados' },
  ...CONTENT_STATUS.map((value) => ({ value, label: SERVICE_STATUS_LABELS[value] })),
]

export const Route = createFileRoute('/console/services')({
  validateSearch: (search): ServiceQuery => {
    const page = Math.trunc(Number(search.page))
    return {
      q: typeof search.q === 'string' ? search.q : undefined,
      category: typeof search.category === 'string' ? search.category : undefined,
      status: CONTENT_STATUS.find((status) => status === search.status),
      page: Number.isSafeInteger(page) && page > 1 ? page : undefined,
    }
  },
  beforeLoad: ({ context }) => {
    if (
      !SERVICE_ADMIN_PERMISSIONS.some((permission) =>
        context.session?.permissions.includes(permission),
      )
    ) {
      throw redirect({ to: '/console' })
    }
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const [result, professionals, categories] = await Promise.all([
      loadServices({ data: deps }),
      loadServiceProfessionals(),
      loadServiceCategories(),
    ])
    return { result, professionals, categories }
  },
  head: () => ({ meta: [{ title: 'Servicios · Séptima Beauty Clinic' }] }),
  component: ServicesPage,
})

function ServicesPage() {
  const router = useRouter()
  const navigate = Route.useNavigate()
  const { session } = Route.useRouteContext()
  const { result, professionals, categories } = Route.useLoaderData()
  const search = Route.useSearch()
  const { q = '', category = '', status, page = 1 } = search
  const [query, setQuery] = useState(q)
  const [opened, setOpened] = useState<Service | 'new' | null>(null)
  const [target, setTarget] = useState<Service | null>(null)
  const [pending, setPending] = useState(false)
  const canCreate = session?.permissions.includes('service:create') ?? false
  const canUpdate = session?.permissions.includes('service:update') ?? false
  const canArchive = session?.permissions.includes('service:delete') ?? false
  const categoryItems = [
    { value: '', label: 'Todas las categorías' },
    ...(categories.ok ? categories.data : []).map((name) => ({ value: name, label: name })),
  ]
  const editing = opened === 'new' ? null : opened

  useEffect(() => {
    if (query.trim() === q) {
      return undefined
    }
    const timer = setTimeout(() => {
      void navigate({
        replace: true,
        search: { q: query.trim() || undefined, category: category || undefined, status },
      })
    }, 300)
    return () => clearTimeout(timer)
  }, [query, q, category, status, navigate])

  async function handleSave(fields: ServiceCreate) {
    const saved = await saveService({ data: { id: editing?.id ?? null, fields } })
    if (saved.ok) {
      toastManager.add({
        title: editing ? 'Servicio actualizado' : 'Servicio registrado',
        type: 'success',
      })
      await router.invalidate()
    }
    return saved
  }

  async function handleArchive() {
    if (!target || pending) {
      return
    }
    setPending(true)
    try {
      const saved = await archiveService({ data: { id: target.id } })
      if (!saved.ok) {
        toastManager.add({ title: errorCopy(saved.error), type: 'error' })
        return
      }
      setTarget(null)
      setOpened(null)
      toastManager.add({ title: 'Servicio archivado', type: 'success' })
      await router.invalidate()
    } catch {
      toastManager.add({ title: errorCopy('unexpected'), type: 'error' })
    } finally {
      setPending(false)
    }
  }

  function changePage(next: number) {
    void navigate({ search: { ...search, page: next } })
  }

  return (
    <>
      <ConsoleHeader
        title="Servicios"
        description="Administra el catálogo de tratamientos, sus precios y el personal habilitado."
        crumbs={[
          { label: 'Séptima Beauty Clinic', to: '/' },
          { label: 'Consola', to: '/console' },
          { label: 'Servicios' },
        ]}
        actions={
          canCreate && professionals.ok ? (
            <Button
              className="border-brand-gold bg-brand-gold-light text-brand-ink hover:bg-brand-gold-light/80"
              onClick={() => setOpened('new')}
            >
              <PlusIcon /> Registrar servicio
            </Button>
          ) : null
        }
      />
      <div className="flex flex-1 flex-col gap-4 px-4 pb-8">
        <div className="flex flex-wrap gap-2">
          <Input
            type="search"
            aria-label="Buscar servicios"
            placeholder="Buscar por nombre"
            className="sm:max-w-xs"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Select
            items={categoryItems}
            value={category}
            onValueChange={(value) => {
              void navigate({ search: { q: q || undefined, category: value || undefined, status } })
            }}
          >
            <SelectTrigger className="sm:w-48" aria-label="Filtrar por categoría">
              <SelectValue />
            </SelectTrigger>
            <SelectPopup>
              {categoryItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
          <Select
            items={STATUS_ITEMS}
            value={status ?? 'all'}
            onValueChange={(value) => {
              void navigate({
                search: {
                  q: q || undefined,
                  category: category || undefined,
                  status: CONTENT_STATUS.find((item) => item === value),
                },
              })
            }}
          >
            <SelectTrigger className="sm:w-48" aria-label="Filtrar por estado">
              <SelectValue />
            </SelectTrigger>
            <SelectPopup>
              {STATUS_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </div>
        {!categories.ok ? (
          <Alert variant="error">
            <AlertTitle>{errorCopy(categories.error)}</AlertTitle>
          </Alert>
        ) : null}
        {!professionals.ok ? (
          <Alert variant="error">
            <AlertTitle>{errorCopy(professionals.error)}</AlertTitle>
          </Alert>
        ) : null}
        {result.ok ? (
          <Frame className="w-full bg-brand-beige/40">
            <Table variant="card">
              <TableHeadRow>
                {COLUMNS.map((title) => (
                  <TableHeadCell canSort={false} sort={false} key={title}>
                    {title}
                  </TableHeadCell>
                ))}
              </TableHeadRow>
              <TableBody>
                {result.data.services.map((service) => (
                  <TableRow key={service.id}>
                    <TableCell>
                      <Button
                        className="max-w-full px-0"
                        size="sm"
                        variant="link"
                        onClick={() => setOpened(service)}
                      >
                        {service.name}
                      </Button>
                    </TableCell>
                    <TableCell>{service.category ?? '—'}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatPrice(service.priceCents / 100)}
                    </TableCell>
                    <TableCell>{formatDuration(service.durationMinutes)}</TableCell>
                    <TableCell>
                      <Badge variant={service.status === 'published' ? 'success' : 'secondary'}>
                        {SERVICE_STATUS_LABELS[service.status]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {result.data.services.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={COLUMNS.length} className="h-24 text-center">
                      No hay servicios que mostrar.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
            <TableRangeFooter
              noun={{ one: 'servicio', other: 'servicios' }}
              pageIndex={page - 1}
              pageSize={PAGE_SIZE}
              pageCount={Math.max(Math.ceil(result.data.total / PAGE_SIZE), 1)}
              rowCount={result.data.total}
              onNext={() => changePage(page + 1)}
              onPrevious={() => changePage(page - 1)}
              onPageChange={(index) => changePage(index + 1)}
            />
          </Frame>
        ) : (
          <Alert variant="error">
            <AlertTitle>{errorCopy(result.error)}</AlertTitle>
          </Alert>
        )}
      </div>
      {opened ? (
        <ServiceDrawer
          key={editing?.id ?? 'new'}
          service={editing}
          categories={categories.ok ? categories.data : []}
          professionals={professionals.ok ? professionals.data : []}
          canSave={professionals.ok && (editing ? canUpdate : canCreate)}
          canArchive={canArchive}
          canReadSupplies={session?.permissions.includes('supply:read') ?? false}
          canEditSupplies={session?.permissions.includes('supply:update') ?? false}
          onClose={() => setOpened(null)}
          onSave={handleSave}
          onArchive={() => setTarget(editing)}
        />
      ) : null}
      <ConfirmDialog
        open={target !== null}
        key={target?.id ?? 'closed'}
        pending={pending}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setTarget(null)
          }
        }}
        title={`Archivar ${target?.name ?? 'servicio'}`}
        description="El servicio dejará de aparecer en el catálogo público. Su registro se conserva y se puede reactivar."
        confirmLabel="Archivar servicio"
        onConfirm={() => {
          void handleArchive()
        }}
      />
    </>
  )
}
