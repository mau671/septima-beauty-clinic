import { useEffect, useRef, useState } from 'react'
import { POST_IMAGE_TYPES, POST_KINDS, todayInCostaRica } from '@septima/shared'
import type { ContentStatus, Post, PostKind } from '@septima/shared'
import { ImageIcon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import ConsoleDrawer from '#/components/console/ConsoleDrawer.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import OptionSelect from '#/components/console/OptionSelect.tsx'
import { TextAreaField, TextField } from '#/components/console/TextField.tsx'
import { FaqList } from '#/components/home/Faqs.tsx'
import { NewsCard } from '#/components/home/News.tsx'
import { Button } from '#/components/ui/button.tsx'
import { DrawerFooter, DrawerPanel } from '#/components/ui/drawer.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { POST_KIND_LABELS, POST_STATUS } from '#/lib/console-copy.ts'
import { savePost } from '#/lib/console.ts'
import { postImageUrl } from '#/lib/format.ts'
import { shrinkPhoto } from '#/lib/image.ts'

const KIND_ITEMS = POST_KINDS.map((value) => ({ value, label: POST_KIND_LABELS[value] }))

const PUBLISH_LABELS: Record<ContentStatus, string> = {
  draft: 'Publicar',
  published: 'Guardar cambios',
  archived: 'Volver a publicar',
}

const SAVED_MESSAGES: Record<ContentStatus, string> = {
  draft: 'Borrador guardado',
  published: 'Publicado en el sitio',
  archived: 'Publicación archivada',
}

/** Crea o edita una noticia o una pregunta frecuente, con su vista previa. */
export default function PostDrawer({
  post,
  canSave,
  onClose,
  onSaved,
}: {
  post: Post | null
  canSave: boolean
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const [kind, setKind] = useState<PostKind>(post?.kind ?? 'news')
  const [title, setTitle] = useState(post?.title ?? '')
  const [body, setBody] = useState(post?.body ?? '')
  const [startsOn, setStartsOn] = useState(post?.startsOn ?? '')
  const [endsOn, setEndsOn] = useState(post?.endsOn ?? '')
  const [imageUrl, setImageUrl] = useState(post?.imageKey ? postImageUrl(post.imageKey) : null)
  const [imageFile, setImageFile] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingStatus, setPendingStatus] = useState<ContentStatus | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const status = post?.status ?? 'draft'
  const isNews = kind === 'news'
  const disabled = !canSave || pendingStatus !== null

  // Libera la memoria de la vista previa cuando se cambia la imagen o se cierra el panel.
  useEffect(
    () => () => {
      if (imageUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(imageUrl)
      }
    },
    [imageUrl],
  )

  async function handleImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]

    // Sin vaciarlo, elegir otra vez el mismo archivo no avisaría del cambio.
    event.target.value = ''

    if (!file) {
      return
    }

    try {
      const photo = await shrinkPhoto(file)

      setError(null)
      setImageFile(photo)
      setImageUrl(URL.createObjectURL(photo))
    } catch {
      setError('invalid_image')
    }
  }

  async function save(nextStatus: ContentStatus) {
    if (startsOn && endsOn && endsOn < startsOn) {
      setError('invalid_period')
      return
    }

    const form = new FormData()
    const period = isNews ? { startsOn: startsOn || null, endsOn: endsOn || null } : {}

    form.set(
      'fields',
      JSON.stringify({
        ...(post ? { removeImage: !imageUrl } : { kind }),
        ...period,
        title,
        body,
        status: nextStatus,
      }),
    )

    if (post) {
      form.set('id', post.id)
    }

    if (isNews && imageFile) {
      form.set('image', imageFile, 'foto.jpg')
    }

    setPendingStatus(nextStatus)
    setError(null)

    try {
      const result = await savePost({ data: form })

      if (result.ok) {
        onSaved(status === nextStatus && post ? 'Cambios guardados' : SAVED_MESSAGES[nextStatus])
      } else {
        setError(result.error)
      }
    } catch {
      setError('offline')
    } finally {
      setPendingStatus(null)
    }
  }

  return (
    <ConsoleDrawer
      title={post ? POST_KIND_LABELS[post.kind] : 'Crear publicación'}
      description={
        post
          ? `Estado: ${POST_STATUS[post.status].label.toLowerCase()}.`
          : 'Se ve en el sitio cuando la publicas.'
      }
      onClose={onClose}
    >
      <form
        className="contents"
        onSubmit={(event) => {
          event.preventDefault()
          void save(status)
        }}
      >
        <DrawerPanel className="grid gap-5">
          {post ? null : (
            <Field>
              <FieldLabel>Tipo</FieldLabel>
              <OptionSelect
                disabled={disabled}
                items={KIND_ITEMS}
                onValueChange={(value) => {
                  if (value) {
                    setKind(value)
                  }
                }}
                value={kind}
                aria-label="Tipo de publicación"
              />
            </Field>
          )}
          <TextField
            label={isNews ? 'Título' : 'Pregunta'}
            disabled={disabled}
            id="post-title"
            maxLength={160}
            onChange={setTitle}
            pattern=".*\S.*"
            required
            value={title}
          />
          <TextAreaField
            label={isNews ? 'Contenido' : 'Respuesta'}
            disabled={disabled}
            id="post-body"
            maxLength={2000}
            onChange={setBody}
            required
            rows={5}
            value={body}
          />

          {isNews ? (
            <>
              <div className="grid gap-2">
                <span className="font-medium text-sm">Imagen (opcional)</span>
                <input
                  accept={POST_IMAGE_TYPES.join(',')}
                  aria-label="Imagen de la noticia"
                  hidden
                  onChange={(event) => {
                    void handleImage(event)
                  }}
                  ref={fileInput}
                  type="file"
                />
                <div className="flex gap-2">
                  <Button
                    disabled={disabled}
                    onClick={() => fileInput.current?.click()}
                    type="button"
                    variant="outline"
                  >
                    <ImageIcon />
                    {imageUrl ? 'Cambiar imagen' : 'Elegir imagen'}
                  </Button>
                  {imageUrl ? (
                    <Button
                      disabled={disabled}
                      onClick={() => {
                        setImageFile(null)
                        setImageUrl(null)
                      }}
                      type="button"
                      variant="ghost"
                    >
                      Quitar
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label="Se muestra desde"
                  disabled={disabled}
                  id="post-start"
                  onChange={(value) => {
                    setStartsOn(value)
                    setError(null)
                  }}
                  type="date"
                  value={startsOn}
                />
                <TextField
                  label="Hasta"
                  disabled={disabled}
                  id="post-end"
                  onChange={(value) => {
                    setEndsOn(value)
                    setError(null)
                  }}
                  type="date"
                  value={endsOn}
                />
              </div>
            </>
          ) : null}

          <ErrorAlert code={error} />

          <section className="grid gap-2">
            <h3 className="font-medium text-sm">Vista previa</h3>
            <div className="rounded-[2rem] ring-1 ring-border">
              {isNews ? (
                <NewsCard
                  body={body || 'Contenido de la noticia'}
                  date={startsOn || todayInCostaRica()}
                  image={imageUrl}
                  title={title || 'Título de la noticia'}
                />
              ) : (
                <FaqList
                  faqs={[{ id: 'preview', title: title || 'Pregunta', body: body || 'Respuesta' }]}
                  openId="preview"
                />
              )}
            </div>
          </section>
        </DrawerPanel>

        {canSave ? (
          <DrawerFooter>
            {status === 'published' ? (
              <Button
                className="sm:me-auto"
                disabled={disabled}
                onClick={() => {
                  void save('archived')
                }}
                type="button"
                variant="destructive-outline"
              >
                Archivar
              </Button>
            ) : (
              <ActionButton
                disabled={pendingStatus !== null || error === 'invalid_period'}
                loading={pendingStatus === status}
                type="submit"
                variant="outline"
              >
                {status === 'draft' ? 'Guardar borrador' : 'Guardar cambios'}
              </ActionButton>
            )}
            <ActionButton
              disabled={pendingStatus !== null || error === 'invalid_period'}
              loading={pendingStatus === 'published'}
              onClick={(event) => {
                // Enter guarda sin cambiar el estado, publicar exige tocar este botón.
                event.preventDefault()

                if (event.currentTarget.form?.reportValidity()) {
                  void save('published')
                }
              }}
              type="submit"
            >
              {PUBLISH_LABELS[status]}
            </ActionButton>
          </DrawerFooter>
        ) : null}
      </form>
    </ConsoleDrawer>
  )
}
