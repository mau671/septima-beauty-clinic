import { useState } from 'react'
import type { Client } from '@septima/shared'
import ActionButton from '#/components/console/ActionButton.tsx'
import ConsoleDrawer from '#/components/console/ConsoleDrawer.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import { TextAreaField, TextField } from '#/components/console/TextField.tsx'
import { AlertAction } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Checkbox } from '#/components/ui/checkbox.tsx'
import { DrawerClose, DrawerFooter, DrawerPanel } from '#/components/ui/drawer.tsx'
import { errorCopy, shortDate } from '#/lib/console-copy.ts'
import type { ClientSaveResult } from '#/lib/console.ts'

// Estos errores no dependen de los datos, así que se puede reintentar sin cambiarlos.
const RETRYABLE_ERRORS = new Set(['offline', 'unexpected'])

export type ClientFields = Pick<Client, 'fullName' | 'email' | 'phone' | 'notes'>

export default function ClientDrawer({
  client,
  canSave,
  canAnonymize,
  onOpenChange,
  onSubmit,
  onOpenDuplicate,
  onAnonymize,
}: {
  client: Client | null
  canSave: boolean
  canAnonymize: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (fields: ClientFields) => Promise<ClientSaveResult>
  onOpenDuplicate: (client: Client) => void
  onAnonymize: (client: Client) => void
}) {
  const [fullName, setFullName] = useState(client?.fullName ?? '')
  const [phone, setPhone] = useState(client?.phone ?? '')
  const [email, setEmail] = useState(client?.email ?? '')
  const [notes, setNotes] = useState(client?.notes ?? '')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [duplicate, setDuplicate] = useState<Client | null>(null)
  const [pending, setPending] = useState(false)
  const blocked = error !== null && !RETRYABLE_ERRORS.has(error)

  function clearError() {
    setError(null)
    setDuplicate(null)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearError()

    if (!client && !consent) {
      setError('consent_required')
      return
    }

    setPending(true)

    const result = await onSubmit({
      fullName: fullName.trim(),
      phone: phone.trim() || null,
      email: email.trim() || null,
      notes: notes.trim() || null,
    })

    setPending(false)

    if (!result.ok) {
      setError(result.error)
      setDuplicate(result.duplicate ?? null)
      return
    }

    onOpenChange(false)
  }

  return (
    <ConsoleDrawer
      title={client ? client.fullName : 'Registrar clienta'}
      description={
        client?.consentAt
          ? `Dio su consentimiento el ${shortDate(client.consentAt)}.`
          : 'Estos datos son internos y no se muestran en el sitio.'
      }
      onClose={() => onOpenChange(false)}
    >
      <form
        className="contents"
        onChange={clearError}
        onSubmit={(event) => {
          void handleSubmit(event)
        }}
      >
        <DrawerPanel className="grid gap-5">
          <TextField
            label="Nombre completo"
            disabled={!canSave}
            id="client-name"
            maxLength={120}
            onChange={setFullName}
            required
            value={fullName}
          />
          <TextField
            label="Teléfono"
            disabled={!canSave}
            id="client-phone"
            maxLength={40}
            onChange={setPhone}
            placeholder="8888-8888"
            type="tel"
            value={phone}
          />
          <TextField
            label="Correo"
            disabled={!canSave}
            id="client-email"
            onChange={setEmail}
            pattern=".+@.+\..+"
            placeholder="nombre@correo.com"
            title={errorCopy('invalid_email')}
            type="email"
            value={email}
          />
          <TextAreaField
            label="Notas"
            disabled={!canSave}
            id="client-notes"
            maxLength={2000}
            onChange={setNotes}
            rows={3}
            value={notes}
          />

          {client ? (
            <div className="grid gap-1 rounded-lg bg-brand-beige/40 p-3">
              <span className="font-medium text-sm">Historial de citas</span>
              <p className="text-muted-foreground text-sm">Todavía no hay citas registradas.</p>
            </div>
          ) : (
            <label className="flex items-start gap-2 rounded-lg bg-brand-beige/40 p-3 text-sm">
              <Checkbox
                aria-label="Consentimiento de la clienta"
                checked={consent}
                onCheckedChange={(checked) => {
                  setConsent(checked)
                  clearError()
                }}
              />
              La clienta autoriza guardar sus datos personales.
            </label>
          )}

          <ErrorAlert code={error}>
            {duplicate ? (
              <AlertAction>
                <Button
                  onClick={() => onOpenDuplicate(duplicate)}
                  size="xs"
                  type="button"
                  variant="outline"
                >
                  Abrir ficha
                </Button>
              </AlertAction>
            ) : null}
          </ErrorAlert>
        </DrawerPanel>

        <DrawerFooter>
          {client && canAnonymize ? (
            <Button
              className="sm:me-auto"
              onClick={() => onAnonymize(client)}
              type="button"
              variant="destructive-outline"
            >
              Anonimizar
            </Button>
          ) : null}
          <DrawerClose render={<Button type="button" variant="outline" />}>Cancelar</DrawerClose>
          {canSave ? (
            <ActionButton disabled={blocked} loading={pending} type="submit">
              {client ? 'Guardar cambios' : 'Registrar clienta'}
            </ActionButton>
          ) : null}
        </DrawerFooter>
      </form>
    </ConsoleDrawer>
  )
}
