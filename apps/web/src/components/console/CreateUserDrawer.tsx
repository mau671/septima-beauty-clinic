import { useState } from 'react'
import type { Role, UserCreate } from '@septima/shared'
import { CircleAlertIcon, XIcon } from 'lucide-react'
import { PasswordInput } from '#/components/PasswordInput.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Drawer,
  DrawerClose,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerPanel,
  DrawerPopup,
  DrawerTitle,
} from '#/components/ui/drawer.tsx'
import { Field, FieldDescription, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { useIsMobile } from '#/hooks/use-media-query.ts'
import { errorCopy } from '#/lib/console-copy.ts'
import type { ConsoleResult } from '#/lib/console.ts'

/**
 * El alta de una cuenta. Better Auth pide nombre, correo y contraseña, y el rol
 * se elige de los que existen en la base: no hay ninguna lista escrita en el
 * código de esta pantalla.
 *
 * Es el mismo cajón que el resto de las pantallas, en móvil una hoja que sube
 * desde abajo y en escritorio el panel flotante de la derecha.
 */
export default function CreateUserDrawer({
  onOpenChange,
  roles,
  onSubmit,
}: {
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

  const isMobile = useIsMobile()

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

    onOpenChange(false)
  }

  return (
    <Drawer onOpenChange={onOpenChange} open position={isMobile ? 'bottom' : 'right'}>
      <DrawerPopup showBar={isMobile} variant={isMobile ? 'default' : 'inset'}>
        <DrawerHeader className="relative">
          <DrawerTitle>Crear cuenta</DrawerTitle>
          <DrawerDescription>
            Entra con el rol que elijas. Puedes cambiarlo después desde la tabla.
          </DrawerDescription>
          <DrawerClose
            aria-label="Cerrar"
            render={
              <Button
                className="absolute end-3 top-3 rounded-full"
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <XIcon />
          </DrawerClose>
        </DrawerHeader>

        {/* `contents` deja que la cabecera, el panel y el pie sigan siendo las
            secciones del cajón aunque el formulario las envuelva. */}
        <form
          className="contents"
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
        >
          <DrawerPanel className="grid gap-5">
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
                <SelectTrigger aria-label="Rol de la cuenta">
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
          </DrawerPanel>

          <DrawerFooter>
            <DrawerClose render={<Button type="button" variant="outline" />}>Cancelar</DrawerClose>
            <Button loading={pending} type="submit">
              Crear cuenta
            </Button>
          </DrawerFooter>
        </form>
      </DrawerPopup>
    </Drawer>
  )
}
