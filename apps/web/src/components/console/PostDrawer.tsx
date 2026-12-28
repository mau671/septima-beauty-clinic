import { useEffect, useRef, useState } from 'react'
import {
  MAX_POST_IMAGE_BYTES,
  POST_IMAGE_TYPES,
  POST_KINDS,
  todayInCostaRica,
} from '@septima/shared'
import type { ContentStatus, Post, PostKind } from '@septima/shared'
import { CircleAlertIcon, ImageIcon, XIcon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import { FaqList } from '#/components/home/Faqs.tsx'
import { NewsCard } from '#/components/home/News.tsx'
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
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { useIsMobile } from '#/hooks/use-media-query.ts'
import { POST_KIND_LABELS, POST_STATUS, errorCopy } from '#/lib/console-copy.ts'
import { savePost } from '#/lib/console.ts'
import { postImageUrl } from '#/lib/format.ts'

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
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingStatus, setPendingStatus] = useState<ContentStatus | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const isMobile = useIsMobile()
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

  function handleImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]

    // Sin vaciarlo, elegir otra vez el mismo archivo no avisaría del cambio.
    event.target.value = ''

    if (!file) {
      return
    }

    if (!POST_IMAGE_TYPES.some((type) => type === file.type) || file.size > MAX_POST_IMAGE_BYTES) {
      setError('invalid_image')
      return
    }

    setError(null)
    setImageFile(file)
    setImageUrl(URL.createObjectURL(file))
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
      form.set('image', imageFile)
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
    <Drawer
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
      open
      position={isMobile ? 'bottom' : 'right'}
    >
      <DrawerPopup showBar={isMobile} variant={isMobile ? 'default' : 'inset'}>
        <DrawerHeader className="relative">
          <DrawerTitle>{post ? POST_KIND_LABELS[post.kind] : 'Crear publicación'}</DrawerTitle>
          <DrawerDescription>
            {post
              ? `Estado: ${POST_STATUS[post.status].label.toLowerCase()}.`
              : 'Se ve en el sitio cuando la publicas.'}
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
                <Select
                  disabled={disabled}
                  items={KIND_ITEMS}
                  onValueChange={(value) => {
                    if (value) {
                      setKind(value)
                    }
                  }}
                  value={kind}
                >
                  <SelectTrigger aria-label="Tipo de publicación">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectPopup>
                    {KIND_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectPopup>
                </Select>
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="post-title">{isNews ? 'Título' : 'Pregunta'}</FieldLabel>
              <Input
                autoComplete="off"
                disabled={disabled}
                id="post-title"
                maxLength={160}
                onChange={(event) => setTitle(event.target.value)}
                pattern=".*\S.*"
                required
                type="text"
                value={title}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="post-body">{isNews ? 'Contenido' : 'Respuesta'}</FieldLabel>
              <Textarea
                disabled={disabled}
                id="post-body"
                maxLength={2000}
                onChange={(event) => setBody(event.target.value)}
                required
                rows={5}
                value={body}
              />
            </Field>

            {isNews ? (
              <>
                <div className="grid gap-2">
                  <span className="font-medium text-sm">Imagen (opcional)</span>
                  <input
                    accept={POST_IMAGE_TYPES.join(',')}
                    aria-label="Imagen de la noticia"
                    hidden
                    onChange={handleImage}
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
                  <Field>
                    <FieldLabel htmlFor="post-start">Se muestra desde</FieldLabel>
                    <Input
                      disabled={disabled}
                      id="post-start"
                      onChange={(event) => {
                        setStartsOn(event.target.value)
                        setError(null)
                      }}
                      type="date"
                      value={startsOn}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="post-end">Hasta</FieldLabel>
                    <Input
                      disabled={disabled}
                      id="post-end"
                      onChange={(event) => {
                        setEndsOn(event.target.value)
                        setError(null)
                      }}
                      type="date"
                      value={endsOn}
                    />
                  </Field>
                </div>
              </>
            ) : null}

            {error ? (
              <Alert variant="error">
                <CircleAlertIcon />
                <AlertTitle>{errorCopy(error)}</AlertTitle>
              </Alert>
            ) : null}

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
                    faqs={[
                      { id: 'preview', title: title || 'Pregunta', body: body || 'Respuesta' },
                    ]}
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
      </DrawerPopup>
    </Drawer>
  )
}
