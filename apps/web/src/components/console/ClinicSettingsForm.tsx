import { useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import {
  INSTAGRAM_PATTERN,
  MAX_ADVANCE_MINUTES,
  MAX_CANCEL_HOURS,
  WHATSAPP_PATTERN,
} from '@septima/shared'
import type { ClinicSettings } from '@septima/shared'
import ActionButton from '#/components/console/ActionButton.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import QuantityField from '#/components/console/QuantityField.tsx'
import { TextAreaField, TextField } from '#/components/console/TextField.tsx'
import { Button } from '#/components/ui/button.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import { saveClinicSettings } from '#/lib/console.ts'

type Draft = Omit<ClinicSettings, 'minAdvanceMinutes' | 'cancelHours'> & {
  minAdvanceMinutes: number | null
  cancelHours: number | null
}

/** Los datos del centro y sus políticas de cita, que se guardan juntos. */
export default function ClinicSettingsForm({ settings }: { settings: ClinicSettings }) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft>(settings)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function change(fields: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...fields }))
    setError(null)
  }

  async function save() {
    const { minAdvanceMinutes, cancelHours } = draft

    if (minAdvanceMinutes === null || cancelHours === null) {
      return
    }

    setPending(true)
    setError(null)

    try {
      const result = await saveClinicSettings({
        data: {
          ...draft,
          whatsapp: draft.whatsapp || null,
          email: draft.email || null,
          instagram: draft.instagram || null,
          minAdvanceMinutes,
          cancelHours,
        },
      })

      if (result.ok) {
        toastManager.add({ title: 'Configuración actualizada', type: 'success' })
        void router.invalidate()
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
    <form
      className="grid max-w-3xl gap-8"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <fieldset className="grid gap-5 sm:grid-cols-2" disabled={pending}>
        <legend className="mb-4 font-medium">Datos del centro</legend>
        <TextField
          id="clinic-name"
          label="Nombre"
          maxLength={60}
          onChange={(name) => change({ name })}
          pattern=".*\S.*"
          required
          value={draft.name}
        />
        <TextField
          id="clinic-name-rest"
          label="Segunda línea del nombre"
          maxLength={60}
          onChange={(nameRest) => change({ nameRest })}
          placeholder="Opcional"
          value={draft.nameRest}
        />
        <div className="sm:col-span-2">
          <TextAreaField
            id="clinic-about"
            label="Descripción"
            maxLength={300}
            onChange={(about) => change({ about })}
            required
            rows={3}
            value={draft.about}
          />
        </div>
        <TextField
          id="clinic-address"
          label="Dirección"
          maxLength={160}
          onChange={(address) => change({ address })}
          pattern=".*\S.*"
          required
          value={draft.address}
        />
        <TextField
          id="clinic-place"
          label="Distrito y provincia"
          maxLength={80}
          onChange={(place) => change({ place })}
          pattern=".*\S.*"
          required
          value={draft.place}
        />
        <TextField
          id="clinic-whatsapp"
          inputMode="numeric"
          label="WhatsApp"
          onChange={(whatsapp) => change({ whatsapp })}
          pattern={WHATSAPP_PATTERN.source}
          placeholder="50688887777"
          title="Solo números, con el código de país. Por ejemplo, 50688887777."
          value={draft.whatsapp ?? ''}
        />
        <TextField
          id="clinic-email"
          label="Correo"
          maxLength={200}
          onChange={(email) => change({ email })}
          placeholder="nombre@correo.com"
          type="email"
          value={draft.email ?? ''}
        />
        <TextField
          id="clinic-instagram"
          label="Instagram"
          maxLength={200}
          onChange={(instagram) => change({ instagram })}
          pattern={INSTAGRAM_PATTERN.source}
          placeholder="https://www.instagram.com/usuario"
          title="El enlace del perfil. Por ejemplo, https://www.instagram.com/usuario."
          type="url"
          value={draft.instagram ?? ''}
        />
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2" disabled={pending}>
        <legend className="font-medium">Políticas de cita</legend>
        <p className="text-muted-foreground text-sm sm:col-span-2">
          Se aplican a las reservas y cancelaciones nuevas. Las citas ya agendadas no cambian.
        </p>
        <QuantityField
          id="clinic-advance"
          label="Anticipación mínima para reservar (minutos)"
          max={MAX_ADVANCE_MINUTES}
          onChange={(minAdvanceMinutes) => change({ minAdvanceMinutes })}
          value={draft.minAdvanceMinutes}
        />
        <QuantityField
          id="clinic-cancel"
          label="Plazo para cancelar (horas antes)"
          max={MAX_CANCEL_HOURS}
          onChange={(cancelHours) => change({ cancelHours })}
          value={draft.cancelHours}
        />
      </fieldset>

      <ErrorAlert code={error} />

      <div className="flex justify-end gap-2">
        <Button disabled={pending} onClick={() => change(settings)} type="button" variant="outline">
          Descartar cambios
        </Button>
        <ActionButton loading={pending} type="submit">
          Guardar cambios
        </ActionButton>
      </div>
    </form>
  )
}
