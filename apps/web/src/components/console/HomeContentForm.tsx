import { useState } from 'react'
import { Link, useRouter } from '@tanstack/react-router'
import type { HomeContent, RichTextValue } from '@septima/shared'
import { richTextFromPlainText, richTextToPlainText } from '@septima/shared'
import ActionButton from '#/components/console/ActionButton.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import PhotoListField from '#/components/console/PhotoListField.tsx'
import type { PhotoDraft } from '#/components/console/PhotoListField.tsx'
import RichTextEditor from '#/components/rich-text/RichTextEditor.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import { saveHomeContent } from '#/lib/console.ts'
import { heroPhotoUrl } from '#/lib/format.ts'

/**
 * Los textos y las fotos que se ven al entrar al sitio. Los tres textos usan el
 * mismo editor del panel: el eslogan como título y la misión y la visión como
 * cuerpo. Al guardar viajan el documento y su texto plano, que es el que lee la
 * portada.
 */
export default function HomeContentForm({
  content,
  canSave,
}: {
  content: HomeContent
  canSave: boolean
}) {
  const router = useRouter()
  const [slogan, setSlogan] = useState<RichTextValue>(
    () => content.sloganDoc ?? richTextFromPlainText(content.slogan),
  )
  const [mission, setMission] = useState<RichTextValue>(
    () => content.missionDoc ?? richTextFromPlainText(content.mission),
  )
  const [vision, setVision] = useState<RichTextValue>(
    () => content.visionDoc ?? richTextFromPlainText(content.vision),
  )
  const [photos, setPhotos] = useState<Array<PhotoDraft>>(() =>
    content.heroPhotos.map(({ imageKey, label }) => ({
      id: imageKey,
      name: label,
      url: heroPhotoUrl(imageKey),
      label,
      size: 0,
      width: 0,
      height: 0,
      key: imageKey,
      status: 'done' as const,
      progress: 1,
      file: null,
    })),
  )
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const uploading = photos.some((photo) => photo.status === 'uploading')
  const disabled = !canSave || pending || uploading
  const readOnly = canSave ? undefined : 'pointer-events-none opacity-64'

  async function save() {
    setPending(true)
    setError(null)

    try {
      // Las fotos se suben al agregarlas, así que acá solo viajan las que salieron.
      const uploaded = photos.flatMap(({ key, label }) => (key ? [{ imageKey: key, label }] : []))

      const result = await saveHomeContent({
        data: {
          slogan: richTextToPlainText(slogan),
          mission: richTextToPlainText(mission),
          vision: richTextToPlainText(vision),
          sloganDoc: slogan,
          missionDoc: mission,
          visionDoc: vision,
          heroPhotos: uploaded,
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
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button render={<Link to="/" />} variant="outline">
          Previsualizar
        </Button>
        {canSave ? (
          <ActionButton loading={pending} type="submit">
            Guardar cambios
          </ActionButton>
        ) : null}
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-6">
          <Field>
            <FieldLabel htmlFor="home-slogan">Eslogan</FieldLabel>
            <RichTextEditor
              ariaLabel="Eslogan de la portada"
              className={readOnly}
              defaultValue={slogan}
              onChange={setSlogan}
              placeholder="Tratamiento antiedad"
              profile="title"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="home-mission">Misión</FieldLabel>
            <RichTextEditor
              ariaLabel="Misión de la portada"
              className={readOnly}
              defaultValue={mission}
              onChange={setMission}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="home-vision">Visión</FieldLabel>
            <RichTextEditor
              ariaLabel="Visión de la portada"
              className={readOnly}
              defaultValue={vision}
              onChange={setVision}
            />
          </Field>
        </div>

        <PhotoListField
          disabled={disabled}
          onChange={setPhotos}
          onError={setError}
          photos={photos}
        />
      </div>

      <ErrorAlert code={error} />
    </form>
  )
}
