import { useState } from 'react'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { CONTENT_STATUS, POST_KINDS } from '@septima/shared'
import type { Post } from '@septima/shared'
import { ArrowUpDownIcon, CircleAlertIcon, PlusIcon } from 'lucide-react'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import FaqOrderDrawer from '#/components/console/FaqOrderDrawer.tsx'
import PostDrawer from '#/components/console/PostDrawer.tsx'
import PostsTable from '#/components/console/PostsTable.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import { POST_KIND_LABELS, POST_STATUS, errorCopy } from '#/lib/console-copy.ts'
import { loadPosts } from '#/lib/console.ts'
import type { PostQuery } from '#/lib/console.ts'

const KIND_ITEMS = [
  { value: 'all', label: 'Todos los tipos' },
  ...POST_KINDS.map((value) => ({ value, label: POST_KIND_LABELS[value] })),
]
const STATUS_ITEMS = [
  { value: 'all', label: 'Todos los estados' },
  ...CONTENT_STATUS.map((value) => ({ value, label: POST_STATUS[value].label })),
]

export const Route = createFileRoute('/console/content')({
  validateSearch: (search): PostQuery => {
    const page = Math.trunc(Number(search.page))

    return {
      kind: POST_KINDS.find((kind) => kind === search.kind),
      status: CONTENT_STATUS.find((status) => status === search.status),
      page: page > 1 ? page : undefined,
    }
  },
  beforeLoad: ({ context }) => {
    if (!context.session?.permissions.includes('post:read')) {
      throw redirect({ to: '/console' })
    }
  },
  loaderDeps: ({ search }) => search,
  head: () => ({ meta: [{ title: 'Contenido · Séptima Beauty Clinic' }] }),
  loader: async ({ deps }) => ({ result: await loadPosts({ data: deps }) }),
  component: ContentPage,
})

function ContentPage() {
  const router = useRouter()
  const navigate = Route.useNavigate()
  const { session } = Route.useRouteContext()
  const { result } = Route.useLoaderData()
  const { kind, status, page = 1 } = Route.useSearch()
  const [openPost, setOpenPost] = useState<Post | 'new' | null>(null)
  const [isOrdering, setIsOrdering] = useState(false)
  const canCreate = session?.permissions.includes('post:create') ?? false
  const canUpdate = session?.permissions.includes('post:update') ?? false
  const editing = openPost === 'new' ? null : openPost

  function handleSaved(message: string) {
    setOpenPost(null)
    setIsOrdering(false)
    toastManager.add({ title: message, type: 'success' })
    void router.invalidate()
  }

  return (
    <>
      <ConsoleHeader
        actions={
          <div className="flex flex-wrap gap-2">
            {canUpdate ? (
              <Button onClick={() => setIsOrdering(true)} variant="outline">
                <ArrowUpDownIcon />
                Ordenar preguntas
              </Button>
            ) : null}
            {canCreate ? (
              <Button
                className="border-brand-gold bg-brand-gold-light text-brand-ink hover:bg-brand-gold-light/80"
                onClick={() => setOpenPost('new')}
              >
                <PlusIcon />
                Crear publicación
              </Button>
            ) : null}
          </div>
        }
        crumbs={[
          { label: 'Séptima Beauty Clinic', to: '/' },
          { label: 'Consola', to: '/console' },
          { label: 'Contenido' },
        ]}
        description="Las noticias y las preguntas frecuentes del sitio."
        title="Contenido"
      />

      <div className="flex flex-1 flex-col gap-4 px-4 pb-8">
        <div className="flex flex-wrap gap-2">
          <Select
            items={KIND_ITEMS}
            onValueChange={(value) => {
              void navigate({
                search: { kind: POST_KINDS.find((item) => item === value), status },
              })
            }}
            value={kind ?? 'all'}
          >
            <SelectTrigger aria-label="Filtrar por tipo" className="sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectPopup>
              {KIND_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
          <Select
            items={STATUS_ITEMS}
            onValueChange={(value) => {
              void navigate({
                search: { kind, status: CONTENT_STATUS.find((item) => item === value) },
              })
            }}
            value={status ?? 'all'}
          >
            <SelectTrigger aria-label="Filtrar por estado" className="sm:w-48">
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

        {result.ok ? (
          <PostsTable
            onOpen={setOpenPost}
            onPageChange={(next) => {
              void navigate({ search: { kind, status, page: next } })
            }}
            page={page}
            posts={result.data.posts}
            total={result.data.total}
          />
        ) : (
          <Alert variant="error">
            <CircleAlertIcon />
            <AlertTitle>{errorCopy(result.error)}</AlertTitle>
          </Alert>
        )}
      </div>

      {openPost ? (
        <PostDrawer
          canSave={editing ? canUpdate : canCreate}
          key={editing?.id ?? 'new'}
          onClose={() => setOpenPost(null)}
          onSaved={handleSaved}
          post={editing}
        />
      ) : null}
      {isOrdering ? (
        <FaqOrderDrawer
          onClose={() => setIsOrdering(false)}
          onSaved={() => handleSaved('Orden guardado')}
        />
      ) : null}
    </>
  )
}
