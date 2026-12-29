import { useState } from 'react'
import { MAX_HERO_PHOTOS, POST_IMAGE_TYPES } from '@septima/shared'
import { CheckIcon, RotateCcwIcon, XIcon } from 'lucide-react'
import MoveButtons from '#/components/console/MoveButtons.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
import { DitherUpload } from '#/components/ui/chatcn/dither-upload.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { shrinkPhoto } from '#/lib/image.ts'
import { uploadImage } from '#/lib/upload.ts'

// Se mide la foto original: antes de subirla se achica, y ahí sí cabe en los 5 MB de la API.
const MAX_ORIGINAL_BYTES = 25_000_000

/**
 * Una foto del carrusel. Se sube apenas se agrega, así que cada fila lleva su
 * propio avance y su propio error: una que falla no arrastra a las demás.
 */
export type PhotoDraft = {
  id: string
  /** El nombre del archivo, para reconocerlo en la lista. */
  name: string
  url: string
  label: string
  size: number
  width: number
  height: number
  key: string | null
  status: 'uploading' | 'done' | 'error'
  progress: number
  error?: string
  file: Blob | null
}

export default function PhotoListField({
  photos,
  disabled,
  onChange,
  onError,
}: {
  photos: Array<PhotoDraft>
  disabled: boolean
  /** Se usa con la forma funcional: varias subidas terminan a la vez. */
  onChange: React.Dispatch<React.SetStateAction<Array<PhotoDraft>>>
  onError: (code: string | null) => void
}) {
  const [isReading, setIsReading] = useState(false)
  const isLocked = disabled || isReading
  const slotsLeft = MAX_HERO_PHOTOS - photos.length

  function replace(next: PhotoDraft) {
    onChange((current) => current.map((photo) => (photo.id === next.id ? next : photo)))
  }

  async function upload(photo: PhotoDraft) {
    if (!photo.file) {
      return
    }

    const result = await uploadImage(photo.file, (fraction) => {
      replace({ ...photo, progress: fraction, status: 'uploading' })
    })

    if (!result.ok) {
      replace({ ...photo, progress: 0, status: 'error', error: result.error })
      return
    }

    replace({
      ...photo,
      key: result.data,
      progress: 1,
      status: 'done',
      error: undefined,
    })
  }

  async function addPhotos(files: Array<File>) {
    setIsReading(true)
    onError(files.length > slotsLeft ? 'too_many_photos' : null)

    try {
      const drafts = await Promise.all(
        files.slice(0, slotsLeft).map(async (file): Promise<PhotoDraft> => {
          const shrunk = await shrinkPhoto(file)
          const bitmap = await createImageBitmap(shrunk)

          return {
            id: crypto.randomUUID(),
            name: file.name,
            url: URL.createObjectURL(shrunk),
            label: '',
            size: shrunk.size,
            width: bitmap.width,
            height: bitmap.height,
            key: null,
            status: 'uploading',
            progress: 0,
            file: shrunk,
          }
        }),
      )

      onChange((current) => [...current, ...drafts])
      await Promise.all(drafts.map(upload))
    } catch {
      onError('invalid_image')
    } finally {
      setIsReading(false)
    }
  }

  return (
    <fieldset className="grid gap-4">
      <legend className="mb-1 font-medium text-sm">Fotos principales</legend>
      {/* Siempre presente: es la regla del campo, no un aviso de la lista. */}
      <p className="text-muted-foreground text-sm">
        Se muestran en este orden y caben hasta {MAX_HERO_PHOTOS}.
      </p>

      {/* El cuadro de siempre: se arrastra o se elige, y las fotos entran debajo,
          dentro del mismo cuadro. */}
      <DitherUpload
        accept={POST_IMAGE_TYPES.join(',')}
        disabled={isLocked || slotsLeft === 0}
        maxSize={MAX_ORIGINAL_BYTES}
        multiple
        onFiles={(files) => {
          void addPhotos(files)
        }}
        onReject={() => {
          onError('invalid_image')
        }}
        progress={0}
      >
        {photos.length > 0 ? (
          <ol className="mt-3 grid list-none gap-4 p-0">
            {photos.map((photo, index) => (
              <li className="flex min-w-0 items-center gap-4" key={photo.id}>
                <DitherUpload
                  className="w-24 shrink-0 self-center"
                  file={{ name: photo.name, size: photo.size, src: photo.url }}
                  progress={photo.progress}
                  ratio={
                    photo.width > 0 && photo.height > 0 ? photo.width / photo.height : undefined
                  }
                  variant="thumb"
                />

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  {/* Las mismas piezas que la fila del componente: nombre, X y estado. */}
                  <div className="flex h-[18px] items-center justify-between gap-3">
                    <span className="min-w-0 truncate font-mono font-medium text-sm">
                      {photo.name || 'Foto'}
                    </span>
                    <Button
                      aria-label={`Quitar la foto ${index + 1}`}
                      className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent"
                      disabled={isLocked}
                      onClick={() =>
                        onChange((current) => current.filter((other) => other.id !== photo.id))
                      }
                      size="icon-sm"
                      type="button"
                      variant="ghost"
                    >
                      <XIcon />
                    </Button>
                  </div>

                  <div className="flex h-[18px] min-w-0 items-center">
                    {photo.status === 'error' ? (
                      <span className="flex min-w-0 flex-1 items-center justify-between gap-2 text-[13px]">
                        <span className="text-destructive min-w-0 truncate">
                          {errorCopy(photo.error ?? 'unexpected')}
                        </span>
                        <Button
                          disabled={isLocked}
                          onClick={() => {
                            replace({ ...photo, status: 'uploading', error: undefined })
                            void upload(photo)
                          }}
                          size="xs"
                          type="button"
                          variant="ghost"
                        >
                          <RotateCcwIcon />
                          Reintentar
                        </Button>
                      </span>
                    ) : photo.status === 'uploading' ? (
                      <DitherUpload progress={photo.progress} variant="bar" />
                    ) : (
                      <span className="flex flex-1 items-center gap-3 text-[13px]">
                        <span className="text-success-foreground inline-flex items-center gap-1.5">
                          <CheckIcon className="size-4" />
                          Subido
                        </span>
                        <span className="text-muted-foreground ms-auto tabular-nums">
                          {photo.size > 0
                            ? `${Math.max(1, Math.round(photo.size / 1000))} KB`
                            : null}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Siempre presente, deshabilitada hasta que la foto sube:
                      así la fila no cambia de alto al terminar. */}
                  <div className="flex items-center gap-2">
                    <Input
                      aria-label={`Descripción de la foto ${index + 1}`}
                      className="min-w-40 flex-1"
                      disabled={isLocked || photo.status !== 'done'}
                      maxLength={80}
                      onChange={(event) => {
                        onChange((current) =>
                          current.map((other) =>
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
                    <MoveButtons
                      disabled={isLocked || photo.status !== 'done'}
                      index={index}
                      items={photos}
                      name={`la foto ${index + 1}`}
                      onChange={onChange}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        ) : null}
      </DitherUpload>
    </fieldset>
  )
}
