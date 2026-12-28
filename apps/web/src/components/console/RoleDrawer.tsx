import { useState } from 'react'
import type { PermissionCatalog, PermissionSet, Role, RoleCreate } from '@septima/shared'
import { CircleAlertIcon, XIcon } from 'lucide-react'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Checkbox } from '#/components/ui/checkbox.tsx'
import { CheckboxGroup } from '#/components/ui/checkbox-group.tsx'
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
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '#/components/ui/number-field.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { useIsMobile } from '#/hooks/use-media-query.ts'
import { actionLabel, errorCopy, resourceLabel } from '#/lib/console-copy.ts'
import type { ConsoleResult } from '#/lib/console.ts'

/**
 * El editor de un rol: nombre, descripción, orden y la matriz de permisos que
 * entrega la API en `/permissions`. La matriz se dibuja desde esa respuesta y
 * no desde una lista escrita acá, así una acción nueva aparece sola.
 *
 * Los permisos van como `recurso:acción` en un solo grupo de casillas, y al
 * guardar se vuelven a agrupar por recurso, que es la forma que espera la API.
 *
 * En móvil entra desde abajo, como una hoja con su barra para arrastrarla; en
 * escritorio es un panel flotante a la derecha. Es el mismo cajón con otra
 * posición: el contenido no cambia, y el formulario sigue siendo el mismo.
 */

/** El conjunto de permisos como la lista plana que usa el grupo de casillas. */
function flattenPermissions(permissions: PermissionSet): Array<string> {
  return Object.entries(permissions).flatMap(([resource, actions]) =>
    actions.map((action) => `${resource}:${action}`),
  )
}

function groupPermissions(values: Array<string>): PermissionSet {
  const permissions: Record<string, Array<string>> = {}

  for (const value of values) {
    const separator = value.indexOf(':')

    if (separator === -1) {
      continue
    }

    const resource = value.slice(0, separator)
    const action = value.slice(separator + 1)
    permissions[resource] = [...(permissions[resource] ?? []), action]
  }

  return permissions
}

const SLUG_PATTERN = /^[a-z][a-z0-9]*$/

export default function RoleDrawer({
  onOpenChange,
  role,
  catalog,
  onSubmit,
}: {
  onOpenChange: (open: boolean) => void
  /** El rol que se edita, o null para crear uno nuevo. */
  role: Role | null
  catalog: PermissionCatalog
  onSubmit: (input: RoleCreate) => Promise<ConsoleResult<null>>
}) {
  const [slug, setSlug] = useState(role?.slug ?? '')
  const [label, setLabel] = useState(role?.label ?? '')
  const [description, setDescription] = useState(role?.description ?? '')
  const [rank, setRank] = useState(role?.rank ?? 10)
  const [selection, setSelection] = useState<Array<string>>(
    flattenPermissions(role?.permissions ?? {}),
  )
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const isMobile = useIsMobile()
  const editing = role !== null

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const cleanSlug = slug.trim()

    if (!editing && !SLUG_PATTERN.test(cleanSlug)) {
      setError('El identificador va en minúsculas, sin guiones ni espacios, como staff.')
      return
    }

    if (!label.trim()) {
      setError('Ponle un nombre al rol: es el que se ve en la tabla y en las cuentas.')
      return
    }

    setPending(true)
    setError(null)

    const result = await onSubmit({
      slug: cleanSlug,
      label: label.trim(),
      description: description.trim() ? description.trim() : null,
      rank: Math.max(0, Math.min(1000, rank)),
      permissions: groupPermissions(selection),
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
          <DrawerTitle>{editing ? `Editar ${role.label}` : 'Crear rol'}</DrawerTitle>
          <DrawerDescription>
            {editing
              ? 'Los cambios aplican apenas se guardan.'
              : 'Un rol nuevo no le da acceso a nadie hasta que se lo asignes a una cuenta.'}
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
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="role-slug">Identificador</FieldLabel>
                <Input
                  autoComplete="off"
                  disabled={editing}
                  id="role-slug"
                  onChange={(event) => setSlug(event.target.value)}
                  placeholder="recepcion"
                  type="text"
                  value={slug}
                />
                <FieldDescription>
                  {editing
                    ? 'No se puede cambiar: lo usan las cuentas que ya tienen el rol.'
                    : 'Minúsculas y números, sin guiones.'}
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="role-rank">Orden</FieldLabel>
                <NumberField
                  id="role-rank"
                  max={1000}
                  min={0}
                  onValueChange={(value) => setRank(value ?? 0)}
                  step={1}
                  value={rank}
                >
                  <NumberFieldGroup>
                    <NumberFieldDecrement />
                    <NumberFieldInput />
                    <NumberFieldIncrement />
                  </NumberFieldGroup>
                </NumberField>
                <FieldDescription>El más bajo va primero en la tabla.</FieldDescription>
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="role-label">Nombre</FieldLabel>
              <Input
                id="role-label"
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Recepción"
                required
                type="text"
                value={label}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="role-description">Para qué sirve</FieldLabel>
              <Textarea
                id="role-description"
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Recibe a las clientas y agenda las citas."
                rows={2}
                value={description}
              />
            </Field>

            <div className="grid gap-3">
              <div className="grid gap-1">
                <span className="font-medium text-sm">Permisos</span>
                <p className="text-muted-foreground text-xs">
                  Cada permiso agrega los que necesita para funcionar, como la lectura de lo que
                  edita.
                </p>
              </div>
              <CheckboxGroup className="gap-4" onValueChange={setSelection} value={selection}>
                {catalog.map((entry) => (
                  <div className="grid gap-2" key={entry.resource}>
                    <span className="font-medium text-muted-foreground text-xs">
                      {resourceLabel(entry.resource)}
                    </span>
                    <div className="flex flex-wrap gap-x-4 gap-y-2">
                      {entry.actions.map((entryAction) => (
                        <label className="flex items-center gap-2 text-sm" key={entryAction.action}>
                          <Checkbox
                            aria-label={`${resourceLabel(entry.resource)}: ${actionLabel(entryAction.action)}`}
                            value={`${entry.resource}:${entryAction.action}`}
                          />
                          {actionLabel(entryAction.action)}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </CheckboxGroup>
            </div>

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
              {editing ? 'Guardar rol' : 'Crear rol'}
            </Button>
          </DrawerFooter>
        </form>
      </DrawerPopup>
    </Drawer>
  )
}
