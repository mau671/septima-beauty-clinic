import { useRef, useState } from 'react'
import { MAX_HERO_PHOTOS, POST_IMAGE_TYPES } from '@septima/shared'
import { ImagePlusIcon, Trash2Icon } from 'lucide-react'
import MoveButtons from '#/components/console/MoveButtons.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
import { shrinkPhoto } from '#/lib/image.ts'

/** Una foto del carrusel. `file` solo existe mientras no se haya subido. */
export type HeroPhotoDraft = { id: string; url: string; label: string; file: Blob | null }

async function toDraft(file: File): Promise<HeroPhotoDraft> {
  const photo = await shrinkPhoto(file)

  return { id: crypto.randomUUID(), url: URL.createObjectURL(photo), label: '', file: photo }
}

export default function HeroPhotosField({
  photos,
  disabled,
  onChange,
  onError,
}: {
  photos: Array<HeroPhotoDraft>
  disabled: boolean
  onChange: (photos: Array<HeroPhotoDraft>) => void
  onError: (code: string | null) => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [isReading, setIsReading] = useState(false)
  const isLocked = disabled || isReading
  const slotsLeft = MAX_HERO_PHOTOS - photos.length

  async function addPhotos(files: Array<File>) {
    setIsReading(true)
    onError(files.length > slotsLeft ? 'too_many_photos' : null)

    try {
      onChange([...photos, ...(await Promise.all(files.slice(0, slotsLeft).map(toDraft)))])
    } catch {
      onError('invalid_image')
    } finally {
      setIsReading(false)
    }
  }

  return (
    <fieldset className="grid gap-4">
      <legend className="mb-1 font-medium text-sm">Fotos del carrusel</legend>
      <p className="text-muted-foreground text-sm">
        {photos.length === 0
          ? 'El sitio muestra fotos de ejemplo hasta que agregues las tuyas.'
          : `Se muestran en este orden. Caben hasta ${MAX_HERO_PHOTOS}.`}
      </p>
      {photos.length > 0 ? (
        <ol className="grid list-none gap-3 p-0">
          {photos.map((photo, index) => (
            <li
              className="flex flex-wrap items-center gap-3 rounded-lg bg-brand-beige/40 p-3"
              key={photo.id}
            >
              <img alt="" className="size-20 rounded-md object-cover" src={photo.url} />
              <Input
                aria-label={`Descripción de la foto ${index + 1}`}
                className="min-w-40 flex-1"
                disabled={isLocked}
                maxLength={80}
                onChange={(event) => {
                  onChange(
                    photos.map((other) =>
                      other.id === photo.id ? { ...other, label: event.target.value } : other,
                    ),
                  )
                }}
                pattern=".*\S.*"
                placeholder="Qué se ve en la foto"
                required
                type="text"
                value={photo.label}
              />
              <div className="flex">
                <MoveButtons
                  disabled={isLocked}
                  index={index}
                  items={photos}
                  name={`la foto ${index + 1}`}
                  onChange={onChange}
                />
                <Button
                  aria-label={`Quitar la foto ${index + 1}`}
                  disabled={isLocked}
                  onClick={() => onChange(photos.filter((other) => other.id !== photo.id))}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  <Trash2Icon />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      <input
        accept={POST_IMAGE_TYPES.join(',')}
        aria-label="Fotos del carrusel"
        hidden
        multiple
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]

          // Sin vaciarlo, elegir otra vez el mismo archivo no avisaría del cambio.
          event.target.value = ''
          void addPhotos(files)
        }}
        ref={fileInput}
        type="file"
      />
      <Button
        className="justify-self-start"
        disabled={isLocked || slotsLeft === 0}
        loading={isReading}
        onClick={() => fileInput.current?.click()}
        type="button"
        variant="outline"
      >
        <ImagePlusIcon />
        Agregar fotos
      </Button>
    </fieldset>
  )
}
