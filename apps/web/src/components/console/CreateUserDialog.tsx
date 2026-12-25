import { useState } from 'react'
import type { Role, UserCreate } from '@septima/shared'
import { CircleAlertIcon } from 'lucide-react'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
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
import { PasswordInput } from '#/components/PasswordInput.tsx'
import { Field, FieldDescription, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import type { ConsoleResult } from '#/lib/console.ts'

/**
 * El alta de una cuenta. Better Auth pide nombre, correo y contraseña, y el rol
 * se elige de los que existen en la base: no hay ninguna lista escrita en el
 * código de esta pantalla.
 */
export default function CreateUserDialog({
  open,
  onOpenChange,
  roles,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  roles: Array<Role>
  onSubmit: (input: UserCreate) => Promise<ConsoleResult<null>>
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState(roles.find((item) => item.isDefault)?.slug ?? '')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!role) {
      setError('Elige un rol para la cuenta.')
      return
    }

    if (password.length < 8) {
      setError(errorCopy('password_too_short'))
      return
    }

    setPending(true)
    setError(null)

    const result = await onSubmit({
      name: name.trim(),
      email: email.trim(),
      password,
      role,
    })

    setPending(false)

    if (!result.ok) {
      setError(errorCopy(result.error))
      return
    }

    setName('')
    setEmail('')
    setPassword('')
    onOpenChange(false)
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogPopup className="sm:max-w-md">
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
        >
          <DialogHeader>
            <DialogTitle>Crear cuenta</DialogTitle>
            <DialogDescription>
              Entra con el rol que elijas. Puedes cambiarlo después desde la tabla.
            </DialogDescription>
          </DialogHeader>
          <DialogPanel className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="user-name">Nombre</FieldLabel>
              <Input
                autoComplete="name"
                id="user-name"
                onChange={(event) => setName(event.target.value)}
                placeholder="Ana Solís"
                required
                type="text"
                value={name}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="user-email">Correo</FieldLabel>
              <Input
                autoComplete="email"
                id="user-email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="ana@correo.com"
                required
                type="email"
                value={email}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="user-password">Contraseña</FieldLabel>
              <PasswordInput
                autoComplete="new-password"
                id="user-password"
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                required
                value={password}
              />
              <FieldDescription>
                Necesita al menos 8 caracteres. Se la pasas a la persona y puede cambiarla después.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel>Rol</FieldLabel>
              <Select
                items={roles.map((item) => ({ label: item.label, value: item.slug }))}
                onValueChange={(value) => setRole(value ?? '')}
                value={role}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectPopup>
                  {roles.map((item) => (
                    <SelectItem key={item.slug} value={item.slug}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
            </Field>
            {error ? (
              <Alert variant="error">
                <CircleAlertIcon />
                <AlertTitle>{error}</AlertTitle>
              </Alert>
            ) : null}
          </DialogPanel>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>Cancelar</DialogClose>
            <Button loading={pending} type="submit">
              Crear cuenta
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  )
}
