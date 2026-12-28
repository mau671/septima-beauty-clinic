import { useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { MAX_PURPOSE_LENGTH } from '@septima/shared'
import type { HomeContent } from '@septima/shared'
import ActionButton from '#/components/console/ActionButton.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import HeroPhotosField from '#/components/console/HeroPhotosField.tsx'
import type { HeroPhotoDraft } from '#/components/console/HeroPhotosField.tsx'
import { TextAreaField, TextField } from '#/components/console/TextField.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import { saveHomeContent, uploadHeroPhoto } from '#/lib/console.ts'
import { heroPhotoUrl } from '#/lib/format.ts'

async function uploadDraft(photo: HeroPhotoDraft): Promise<HeroPhotoDraft> {
  if (!photo.file) {
    return photo
  }

  const form = new FormData()
  form.set('image', photo.file, 'foto.jpg')
  const result = await uploadHeroPhoto({ data: form })

  if (!result.ok) {
    throw new Error(result.error)
  }

  URL.revokeObjectURL(photo.url)

  return { ...photo, id: result.data, url: heroPhotoUrl(result.data), file: null }
}

/** Los textos y las fotos que se ven al entrar al sitio. */
export default function HomeContentForm({
  content,
  canSave,
}: {
  content: HomeContent
  canSave: boolean
}) {
  const router = useRouter()
  const [slogan, setSlogan] = useState(content.slogan)
  const [mission, setMission] = useState(content.mission)
  const [vision, setVision] = useState(content.vision)
  const [photos, setPhotos] = useState<Array<HeroPhotoDraft>>(() =>
    content.heroPhotos.map(({ imageKey, label }) => ({
      id: imageKey,
      url: heroPhotoUrl(imageKey),
      label,
      file: null,
    })),
  )
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const disabled = !canSave || pending

  async function save() {
    setPending(true)
    setError(null)

    try {
      const uploaded = await Promise.all(photos.map(uploadDraft))

      // Quedan como subidas aunque falle lo siguiente, para no subirlas dos veces.
      setPhotos(uploaded)

      const result = await saveHomeContent({
        data: {
          slogan,
          mission,
          vision,
          heroPhotos: uploaded.map(({ id, label }) => ({ imageKey: id, label })),
        },
      })

      if (result.ok) {
        toastManager.add({ title: 'Portada actualizada', type: 'success' })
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
      className="grid max-w-3xl gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <TextField
        label="Eslogan"
        disabled={disabled}
        id="home-slogan"
        maxLength={120}
        onChange={setSlogan}
        pattern=".*\S.*"
        required
        value={slogan}
      />
      <TextAreaField
        label="Misión"
        disabled={disabled}
        id="home-mission"
        maxLength={MAX_PURPOSE_LENGTH}
        onChange={setMission}
        placeholder="Si la dejas vacía, no se muestra en el sitio"
        rows={4}
        value={mission}
      />
      <TextAreaField
        label="Visión"
        disabled={disabled}
        id="home-vision"
        maxLength={MAX_PURPOSE_LENGTH}
        onChange={setVision}
        placeholder="Si la dejas vacía, no se muestra en el sitio"
        rows={4}
        value={vision}
      />
      <HeroPhotosField
        disabled={disabled}
        onChange={setPhotos}
        onError={setError}
        photos={photos}
      />
      <ErrorAlert code={error} />
      {canSave ? (
        <ActionButton className="justify-self-start" loading={pending} type="submit">
          Guardar portada
        </ActionButton>
      ) : null}
    </form>
  )
}
