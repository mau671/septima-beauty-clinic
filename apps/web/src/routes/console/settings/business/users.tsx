import { useCallback, useMemo, useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import type { UserCreate, UserSummary } from '@septima/shared'
import { CircleAlertIcon, PlusIcon } from 'lucide-react'
import ChangeRolesDialog from '#/components/console/ChangeRolesDialog.tsx'
import ConfirmDialog from '#/components/console/ConfirmDialog.tsx'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import CreateUserDialog from '#/components/console/CreateUserDialog.tsx'
import SettingsTabs from '#/components/console/SettingsTabs.tsx'
import UsersTable from '#/components/console/UsersTable.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { createUserAccount, loadUsers, removeUser, updateUserRole } from '#/lib/console.ts'

export const Route = createFileRoute('/console/settings/business/users')({
  head: () => ({ meta: [{ title: 'Usuarios · Séptima Beauty Clinic' }] }),
  loader: async () => ({ result: await loadUsers() }),
  component: UsersPage,
})

/**
 * Las cuentas del equipo. Crear, cambiar de rol y eliminar: el alta la resuelve
 * el plugin de admin de Better Auth y el resto, las rutas de usuarios de la API,
 * así que acá solo se arma la pantalla y se pide de nuevo la lista después de
 * cada cambio.
 */
function UsersPage() {
  const router = useRouter()
  const { session } = Route.useRouteContext()
  const { result } = Route.useLoaderData()
  const [createOpen, setCreateOpen] = useState(false)
  const [roleTarget, setRoleTarget] = useState<UserSummary | null>(null)
  const [deleteTargets, setDeleteTargets] = useState<Array<UserSummary>>([])
  const [pending, setPending] = useState(false)

  const data = useMemo(
    () => (result.ok ? result.data : { users: [], roles: [] }),
    [result],
  )
  const { users, roles } = data

  // Las columnas de la tabla se arman con estos callbacks: si cambian de
  // identidad en cada render, la tabla reconstruye las columnas sin necesidad.
  const pickRoleTarget = useCallback((user: UserSummary) => setRoleTarget(user), [])
  const pickOne = useCallback((user: UserSummary) => setDeleteTargets([user]), [])
  const pickSelection = useCallback(
    (ids: Array<string>) => setDeleteTargets(users.filter((user) => ids.includes(user.id))),
    [users],
  )

  if (!session) {
    return null
  }

  const { permissions } = session
  const canCreate = permissions.includes('user:create')
  const canChangeRole = permissions.includes('user:set-role')
  const canDelete = permissions.includes('user:delete')

  async function handleCreate(input: UserCreate) {
    const created = await createUserAccount({ data: input })

    if (created.ok) {
      toastManager.add({
        description: `Entra con ${input.email}`,
        title: `Cuenta de ${input.name} creada`,
        type: 'success',
      })
      await router.invalidate()
    }

    return created
  }

  async function handleChangeRole(input: { id: string; role: Array<string> }) {
    const updated = await updateUserRole({ data: input })

    if (updated.ok) {
      toastManager.add({ title: 'Roles actualizados', type: 'success' })
      await router.invalidate()
    }

    return updated
  }

  async function handleDelete() {
    if (deleteTargets.length === 0) {
      return
    }

    setPending(true)

    const failed: Array<string> = []

    for (const target of deleteTargets) {
      const removed = await removeUser({ data: { id: target.id } })

      if (!removed.ok) {
        failed.push(`${target.name}: ${errorCopy(removed.error)}`)
      }
    }

    setPending(false)
    setDeleteTargets([])
    await router.invalidate()

    if (failed.length > 0) {
      toastManager.add({
        description: failed.join(' '),
        title: 'No pudimos eliminar todas las cuentas',
        type: 'error',
      })

      return
    }

    const singular = deleteTargets.length === 1

    toastManager.add({
      title: singular
        ? `Cuenta de ${deleteTargets[0].name} eliminada`
        : `${deleteTargets.length} cuentas eliminadas`,
      type: 'success',
    })
  }

  return (
    <>
      <ConsoleHeader
        actions={
          canCreate ? (
            <Button onClick={() => setCreateOpen(true)}>
              <PlusIcon />
              Crear cuenta
            </Button>
          ) : null
        }
        crumbs={[
          { label: 'Séptima Beauty Clinic', to: '/' },
          { label: 'Consola', to: '/console' },
          { label: 'Configuración', to: '/console/settings' },
          { label: 'Usuarios' },
        ]}
        description="Quién entra al panel y con qué rol."
        tabs={<SettingsTabs />}
        title="Usuarios"
      />

      <div className="flex flex-1 flex-col px-4 pb-8">
        {result.ok ? (
          <UsersTable
            canChangeRole={canChangeRole}
            canDelete={canDelete}
            currentUserId={session.user.id}
            onChangeRole={pickRoleTarget}
            onDelete={pickOne}
            onDeleteSelection={pickSelection}
            roles={roles}
            users={users}
          />
        ) : (
          <Alert variant="error">
            <CircleAlertIcon />
            <AlertTitle>{errorCopy(result.error)}</AlertTitle>
          </Alert>
        )}
      </div>

      <CreateUserDialog
        onOpenChange={setCreateOpen}
        onSubmit={handleCreate}
        open={createOpen}
        roles={roles}
      />

      {roleTarget ? (
        <ChangeRolesDialog
          onOpenChange={(open) => {
            if (!open) {
              setRoleTarget(null)
            }
          }}
          onSubmit={handleChangeRole}
          roles={roles}
          user={roleTarget}
        />
      ) : null}

      <ConfirmDialog
        confirmLabel={deleteTargets.length === 1 ? 'Eliminar cuenta' : 'Eliminar cuentas'}
        description="Se borran el acceso y las sesiones abiertas de esa cuenta. No se puede deshacer."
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
            ? `¿Eliminar la cuenta de ${deleteTargets[0].name}?`
            : `¿Eliminar ${deleteTargets.length} cuentas?`
        }
      />
    </>
  )
}
