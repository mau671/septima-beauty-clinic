import { useState } from 'react'
import type { Role, UserSummary } from '@septima/shared'
import { CircleAlertIcon } from 'lucide-react'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Checkbox } from '#/components/ui/checkbox.tsx'
import { CheckboxGroup } from '#/components/ui/checkbox-group.tsx'
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from '#/components/ui/dialog.tsx'
import { errorCopy, roleNames } from '#/lib/console-copy.ts'
import type { ConsoleResult } from '#/lib/console.ts'

/**
 * Los roles de una cuenta. Una cuenta puede tener más de uno y se suman: vale
 * el permiso de cualquiera de ellos. La API rechaza dejar el sistema sin nadie
 * que administre, y acá se explica por qué.
 *
 * Se monta recién cuando hay una cuenta elegida, así el estado arranca con sus
 * roles y no hace falta sincronizarlo con un efecto.
 */
export default function ChangeRolesDialog({
  onOpenChange,
  user,
  roles,
  onSubmit,
}: {
  onOpenChange: (open: boolean) => void
  user: UserSummary
  roles: Array<Role>
  onSubmit: (input: { id: string; role: Array<string> }) => Promise<ConsoleResult<null>>
}) {
  const [selection, setSelection] = useState<Array<string>>(roleNames(user.role))
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (selection.length === 0) {
      setError('Deja al menos un rol: sin rol la cuenta no puede hacer nada.')
      return
    }

    setPending(true)
    setError(null)

    const result = await onSubmit({ id: user.id, role: selection })

    setPending(false)

    if (!result.ok) {
      setError(errorCopy(result.error))
      return
    }

    onOpenChange(false)
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogPopup className="sm:max-w-md">
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
        >
          <DialogHeader>
            <DialogTitle>Cambiar el rol de {user.name}</DialogTitle>
            <DialogDescription>
              El cambio aplica apenas se guarda.
            </DialogDescription>
          </DialogHeader>
          <DialogPanel className="grid gap-4">
            {roles.length > 0 ? (
              <CheckboxGroup onValueChange={setSelection} value={selection}>
                {roles.map((role) => (
                  <label className="flex items-start gap-2.5" key={role.slug}>
                    <Checkbox aria-label={role.label} className="mt-0.5" value={role.slug} />
                    <span className="grid gap-0.5">
                      <span className="font-medium text-sm">{role.label}</span>
                      <span className="text-muted-foreground text-xs">
                        {role.description ?? 'Sin descripción'}
                      </span>
                    </span>
                  </label>
                ))}
              </CheckboxGroup>
            ) : (
              <Alert>
                <CircleAlertIcon />
                <AlertTitle>
                  No hay roles que mostrar porque tu cuenta no puede verlos.
                </AlertTitle>
              </Alert>
            )}
            {error ? (
              <Alert variant="error">
                <CircleAlertIcon />
                <AlertTitle>{error}</AlertTitle>
              </Alert>
            ) : null}
          </DialogPanel>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>Cancelar</DialogClose>
            <Button disabled={roles.length === 0} loading={pending} type="submit">
              Guardar roles
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  )
}
