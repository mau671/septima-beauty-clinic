import { useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import type { Supplier } from '@septima/shared'
import { CircleAlertIcon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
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
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { saveSupplier } from '#/lib/console.ts'

/** Los datos de un proveedor, para registrarlo o corregirlo sin salir del insumo. */
export default function SupplierDialog({
  supplier,
  onClose,
  onSaved,
}: {
  supplier: Supplier | null
  onClose: () => void
  onSaved: (supplier: Supplier) => void
}) {
  const router = useRouter()
  const [name, setName] = useState(supplier?.name ?? '')
  const [phone, setPhone] = useState(supplier?.phone ?? '')
  const [email, setEmail] = useState(supplier?.email ?? '')
  const [notes, setNotes] = useState(supplier?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)

    try {
      const result = await saveSupplier({
        data: {
          id: supplier?.id ?? null,
          fields: {
            name: name.trim(),
            phone: phone.trim() || null,
            email: email.trim() || null,
            notes: notes.trim() || null,
          },
        },
      })

      if (result.ok) {
        // Se recarga antes de cerrar, para que la lista ya traiga al proveedor elegido.
        await router.invalidate()
        onSaved(result.data)
      } else {
        setError(result.error)
      }
    } catch {
      setError('offline')
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
      open
    >
      <DialogPopup className="sm:max-w-md">
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
        >
          <DialogHeader>
            <DialogTitle>{supplier ? 'Editar proveedor' : 'Nuevo proveedor'}</DialogTitle>
            <DialogDescription>
              {supplier
                ? 'El cambio se ve en todos sus insumos.'
                : 'Solo se ve en la consola, no en el sitio.'}
            </DialogDescription>
          </DialogHeader>
          <DialogPanel className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="supplier-name">Nombre</FieldLabel>
              <Input
                autoComplete="off"
                id="supplier-name"
                maxLength={120}
                onChange={(event) => {
                  setName(event.target.value)
                  setError(null)
                }}
                required
                type="text"
                value={name}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="supplier-phone">Teléfono</FieldLabel>
              <Input
                autoComplete="off"
                id="supplier-phone"
                maxLength={40}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="8888-8888"
                type="tel"
                value={phone}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="supplier-email">Correo</FieldLabel>
              <Input
                autoComplete="off"
                id="supplier-email"
                onChange={(event) => setEmail(event.target.value)}
                pattern=".+@.+\..+"
                placeholder="nombre@correo.com"
                title={errorCopy('invalid_email')}
                type="email"
                value={email}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="supplier-notes">Notas</FieldLabel>
              <Textarea
                id="supplier-notes"
                maxLength={2000}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Persona de contacto, días de entrega"
                value={notes}
              />
            </Field>
            {error ? (
              <Alert variant="error">
                <CircleAlertIcon />
                <AlertTitle>{errorCopy(error)}</AlertTitle>
              </Alert>
            ) : null}
          </DialogPanel>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>Cancelar</DialogClose>
            <ActionButton disabled={error === 'duplicate_supplier'} loading={pending} type="submit">
              Guardar proveedor
            </ActionButton>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  )
}
