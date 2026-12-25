import { useEffect, useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import type { Client } from '@septima/shared'
import { CircleAlertIcon, PlusIcon } from 'lucide-react'
import ClientDrawer from '#/components/console/ClientDrawer.tsx'
import type { ClientFields } from '#/components/console/ClientDrawer.tsx'
import ClientsTable from '#/components/console/ClientsTable.tsx'
import ConfirmDialog from '#/components/console/ConfirmDialog.tsx'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { anonymizeClient, createClient, loadClients, updateClient } from '#/lib/console.ts'
import type { ClientQuery } from '#/lib/console.ts'

const SEARCH_DELAY_MS = 300

export const Route = createFileRoute('/console/clients')({
  validateSearch: (search): ClientQuery => {
    const page = Math.trunc(Number(search.page))

    return {
      // El router convierte un teléfono de la URL en número, por eso se pasa a texto.
      q: search.q ? String(search.q) : undefined,
      page: page > 1 ? page : undefined,
    }
  },
  loaderDeps: ({ search }) => search,
  head: () => ({ meta: [{ title: 'Clientas · Séptima Beauty Clinic' }] }),
  loader: async ({ deps }) => ({ result: await loadClients({ data: deps }) }),
  component: ClientsPage,
})

function ClientsPage() {
  const router = useRouter()
  const navigate = Route.useNavigate()
  const { session } = Route.useRouteContext()
  const { result } = Route.useLoaderData()
  const { q = '', page = 1 } = Route.useSearch()
  const [searchText, setSearchText] = useState(q)
  const [openClient, setOpenClient] = useState<Client | 'new' | null>(null)
  const [anonymizeTarget, setAnonymizeTarget] = useState<Client | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const nextQuery = searchText.trim()

    if (nextQuery === q) {
      return undefined
    }

    const timer = setTimeout(() => {
      void navigate({ replace: true, search: { q: nextQuery || undefined } })
    }, SEARCH_DELAY_MS)

    return () => clearTimeout(timer)
  }, [searchText, q, navigate])

  if (!session) {
    return null
  }

  const { permissions } = session
  const canCreate = permissions.includes('client:create')
  const canUpdate = permissions.includes('client:update')
  const canAnonymize = permissions.includes('client:delete')
  const editing = openClient === 'new' ? null : openClient

  async function handleSubmit(fields: ClientFields) {
    const saved = editing
      ? await updateClient({ data: { id: editing.id, fields } })
      : await createClient({ data: { ...fields, consent: true } })

    if (saved.ok) {
      toastManager.add({
        title: editing ? 'Ficha actualizada' : `Ficha de ${fields.fullName} creada`,
        type: 'success',
      })
      await router.invalidate()
    }

    return saved
  }

  async function handleAnonymize() {
    if (!anonymizeTarget) {
      return
    }

    setPending(true)

    const anonymized = await anonymizeClient({ data: { id: anonymizeTarget.id } })

    setPending(false)
    setAnonymizeTarget(null)

    if (!anonymized.ok) {
      toastManager.add({ title: errorCopy(anonymized.error), type: 'error' })
      return
    }

    setOpenClient(null)
    toastManager.add({ title: 'Clienta anonimizada', type: 'success' })
    await router.invalidate()
  }

  return (
    <>
      <ConsoleHeader
        actions={
          canCreate ? (
            <Button
              className="border-brand-gold bg-brand-gold-light text-brand-ink hover:bg-brand-gold-light/80"
              onClick={() => setOpenClient('new')}
            >
              <PlusIcon />
              Registrar clienta
            </Button>
          ) : null
        }
        crumbs={[
          { label: 'Séptima Beauty Clinic', to: '/' },
          { label: 'Consola', to: '/console' },
          { label: 'Clientas' },
        ]}
        description="Las fichas con sus datos de contacto y su consentimiento."
        title="Clientas"
      />

      <div className="flex flex-1 flex-col gap-4 px-4 pb-8">
        <Input
          aria-label="Buscar clientas"
          className="sm:max-w-sm"
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Buscar por nombre, teléfono o correo"
          type="search"
          value={searchText}
        />

        {result.ok ? (
          <ClientsTable
            clients={result.data.clients}
            emptyText={
              q
                ? 'Ninguna clienta coincide con la búsqueda.'
                : 'Todavía no hay clientas registradas.'
            }
            onOpen={setOpenClient}
            onPageChange={(next) => {
              void navigate({ search: { q: q || undefined, page: next } })
            }}
            page={page}
            total={result.data.total}
          />
        ) : (
          <Alert variant="error">
            <CircleAlertIcon />
            <AlertTitle>{errorCopy(result.error)}</AlertTitle>
          </Alert>
        )}
      </div>

      {openClient ? (
        <ClientDrawer
          canAnonymize={canAnonymize}
          canSave={editing ? canUpdate : canCreate}
          client={editing}
          key={editing?.id ?? 'new'}
          onAnonymize={setAnonymizeTarget}
          onOpenChange={(open) => {
            if (!open) {
              setOpenClient(null)
            }
          }}
          onOpenDuplicate={setOpenClient}
          onSubmit={handleSubmit}
        />
      ) : null}

      <ConfirmDialog
        acknowledgement="Sí, entiendo que esta acción es permanente."
        confirmLabel="Anonimizar clienta"
        description="Se borran su nombre, teléfono, correo y notas. No se puede deshacer."
        key={anonymizeTarget?.id ?? 'closed'}
        onConfirm={() => {
          void handleAnonymize()
        }}
        onOpenChange={(open) => {
          if (!open) {
            setAnonymizeTarget(null)
          }
        }}
        open={anonymizeTarget !== null}
        pending={pending}
        title={`¿Seguro que quieres anonimizar a ${anonymizeTarget?.fullName ?? 'esta clienta'}?`}
      />
    </>
  )
}
