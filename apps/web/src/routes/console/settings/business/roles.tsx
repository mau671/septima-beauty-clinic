import { useCallback, useMemo, useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import type { Role, RoleCreate } from '@septima/shared'
import { CircleAlertIcon, PlusIcon } from 'lucide-react'
import ConfirmDialog from '#/components/console/ConfirmDialog.tsx'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import RoleDrawer from '#/components/console/RoleDrawer.tsx'
import RolesTable from '#/components/console/RolesTable.tsx'
import SettingsTabs from '#/components/console/SettingsTabs.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { createRole, deleteRole, loadRoles, updateRole } from '#/lib/console.ts'

export const Route = createFileRoute('/console/settings/business/roles')({
  head: () => ({ meta: [{ title: 'Roles · Séptima Beauty Clinic' }] }),
  loader: async () => ({ result: await loadRoles() }),
  component: RolesPage,
})

/**
 * Los roles y sus permisos. La matriz sale de `/permissions`, que es el
 * contrato de la API: acá no hay ninguna acción escrita a mano, así que una
 * nueva aparece en el editor sin tocar esta pantalla.
 */
function RolesPage() {
  const router = useRouter()
  const { session } = Route.useRouteContext()
  const { result } = Route.useLoaderData()
  const [editing, setEditing] = useState<Role | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [deleteTargets, setDeleteTargets] = useState<Array<Role>>([])
  const [pending, setPending] = useState(false)

  const data = useMemo(
    () => (result.ok ? result.data : { catalog: [], roles: [] }),
    [result],
  )
  const { roles, catalog } = data

  // Las columnas de la tabla se arman con estos callbacks: conviene que no
  // cambien de identidad en cada render.
  const openEdit = useCallback((role: Role) => {
    setEditing(role)
    setDrawerOpen(true)
  }, [])

  const pickOne = useCallback((role: Role) => setDeleteTargets([role]), [])

  const pickSelection = useCallback(
    (slugs: Array<string>) => setDeleteTargets(roles.filter((role) => slugs.includes(role.slug))),
    [roles],
  )

  if (!session) {
    return null
  }

  const { permissions } = session
  const canCreate = permissions.includes('role:create')
  const canUpdate = permissions.includes('role:update')
  const canDelete = permissions.includes('role:delete')

  function openCreate() {
    setEditing(null)
    setDrawerOpen(true)
  }

  async function handleSubmit(input: RoleCreate) {
    // El identificador no se edita, así que al guardar solo viaja en el alta.
    const saved = editing
      ? await updateRole({
          data: {
            slug: editing.slug,
            changes: {
              label: input.label,
              description: input.description,
              rank: input.rank,
              permissions: input.permissions,
            },
          },
        })
      : await createRole({ data: input })

    if (saved.ok) {
      toastManager.add({
        title: editing ? `Rol ${input.label} guardado` : `Rol ${input.label} creado`,
        type: 'success',
      })
      await router.invalidate()
    }

    return saved
  }

  async function handleDelete() {
    if (deleteTargets.length === 0) {
      return
    }

    setPending(true)

    const failed: Array<string> = []

    for (const target of deleteTargets) {
      const removed = await deleteRole({ data: { slug: target.slug } })

      if (!removed.ok) {
        failed.push(errorCopy(removed.error))
      }
    }

    setPending(false)
    setDeleteTargets([])
    await router.invalidate()

    if (failed.length > 0) {
      toastManager.add({
        description: [...new Set(failed)].join(' '),
        title:
          failed.length === deleteTargets.length
            ? 'No pudimos eliminar los roles'
            : 'Algunos roles no se eliminaron',
        type: 'error',
      })

      return
    }

    toastManager.add({
      title:
        deleteTargets.length === 1
          ? `Rol ${deleteTargets[0].label} eliminado`
          : `${deleteTargets.length} roles eliminados`,
      type: 'success',
    })
  }

  return (
    <>
      <ConsoleHeader
        actions={
          canCreate ? (
            <Button onClick={openCreate}>
              <PlusIcon />
              Crear rol
            </Button>
          ) : null
        }
        crumbs={[
          { label: 'Séptima Beauty Clinic', to: '/' },
          { label: 'Consola', to: '/console' },
          { label: 'Configuración', to: '/console/settings' },
          { label: 'Roles' },
        ]}
        description="Qué puede hacer cada rol. Los cambios aplican apenas se guardan."
        tabs={<SettingsTabs />}
        title="Roles"
      />

      <div className="flex flex-1 flex-col px-4 pb-8">
        {result.ok ? (
          <RolesTable
            canEdit={canUpdate || canDelete}
            onDelete={pickOne}
            onDeleteSelection={pickSelection}
            onEdit={openEdit}
            roles={roles}
          />
        ) : (
          <Alert variant="error">
            <CircleAlertIcon />
            <AlertTitle>{errorCopy(result.error)}</AlertTitle>
          </Alert>
        )}
      </div>

      {drawerOpen ? (
        <RoleDrawer
          catalog={catalog}
          onOpenChange={setDrawerOpen}
          onSubmit={handleSubmit}
          role={editing}
        />
      ) : null}

      <ConfirmDialog
        confirmLabel={deleteTargets.length === 1 ? 'Eliminar rol' : 'Eliminar roles'}
        description="Se borra el rol y sus permisos. Las cuentas que lo tienen se quedan sin él. No se puede deshacer."
        onConfirm={() => {
          void handleDelete()
        }}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTargets([])
          }
        }}
        open={deleteTargets.length > 0}
        pending={pending}
        title={
          deleteTargets.length === 1
            ? `¿Eliminar el rol ${deleteTargets[0].label}?`
            : `¿Eliminar ${deleteTargets.length} roles?`
        }
      />
    </>
  )
}
