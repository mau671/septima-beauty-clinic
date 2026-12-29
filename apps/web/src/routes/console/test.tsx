import { useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import type { RichTextValue } from '@septima/shared'
import { emptyRichTextValue, freeSlug, richTextIsEmpty, richTextToSlug } from '@septima/shared'
import { EyeIcon } from 'lucide-react'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import RichTextEditor from '#/components/rich-text/RichTextEditor.tsx'
import RichTextView from '#/components/rich-text/RichTextView.tsx'
import { Button } from '#/components/ui/button.tsx'
import type { DitherUploadFile } from '#/components/ui/chatcn/dither-upload.tsx'
import { DitherUpload } from '#/components/ui/chatcn/dither-upload.tsx'
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from '#/components/ui/dialog.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '#/components/ui/input-group.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'

export const Route = createFileRoute('/console/test')({
  beforeLoad: ({ context }) => {
    if (!context.session?.permissions.includes('post:update')) {
      throw redirect({ to: '/console' })
    }
  },
  head: () => ({ meta: [{ title: 'Texto enriquecido · Séptima Beauty Clinic' }] }),
  component: RichTextPage,
})

/**
 * Slugs ya tomados. Va vacío porque la página es una maqueta: en la pantalla
 * real la lista sale de la base y un choque agrega un sufijo.
 */
const TAKEN: Array<string> = []

const SUMMARY_LIMIT = 160

type PublishStatus = 'draft' | 'published' | 'unlisted' | 'archived'

const STATUS_ITEMS: Array<{ label: string; value: PublishStatus }> = [
  { label: 'Borrador', value: 'draft' },
  { label: 'Publicado', value: 'published' },
  { label: 'No listado', value: 'unlisted' },
  { label: 'Archivado', value: 'archived' },
]

/**
 * La página de prueba del editor: el contenido a la izquierda y el estado de
 * publicación a la derecha, como la pantalla real va a estar armada.
 *
 * No guarda nada. Existe para ver los componentes mientras la pantalla de
 * servicios todavía no los tiene adentro, y se borra cuando eso pase.
 */
function RichTextPage() {
  const [title, setTitle] = useState<RichTextValue>(emptyRichTextValue())
  const [body, setBody] = useState<RichTextValue>(emptyRichTextValue())
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [status, setStatus] = useState<PublishStatus>('draft')
  const [summary, setSummary] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [image, setImage] = useState<DitherUploadFile | null>(null)
  const [imageProgress, setImageProgress] = useState(0)
  const [imageRate, setImageRate] = useState(0)
  const uploadTimer = useRef<number | null>(null)
  const imageSrc = useRef<string | null>(null)

  // El editor es de Slate y monta sobre el DOM, así que espera a hidratar.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- el editor necesita DOM
    setMounted(true)
  }, [])

  useEffect(() => {
    return () => {
      if (uploadTimer.current !== null) {
        window.clearInterval(uploadTimer.current)
      }

      if (imageSrc.current !== null) {
        URL.revokeObjectURL(imageSrc.current)
      }
    }
  }, [])

  // La subida todavía no existe: se simula el avance para ver el componente.
  // Cuando haya endpoint de media, esto pasa a ser el progreso del request.
  function pickImage(files: Array<File>) {
    const file = files[0]

    if (!file) {
      return
    }

    removeImage()

    const src = URL.createObjectURL(file)
    imageSrc.current = src
    setImage({ name: file.name, size: file.size, src })

    const steps = 24
    const stepMs = 45
    let step = 0

    setImageRate(Math.round(file.size / ((steps * stepMs) / 1000)))
    setImageProgress(0)

    uploadTimer.current = window.setInterval(() => {
      step += 1
      setImageProgress(Math.min(1, step / steps))

      if (step >= steps && uploadTimer.current !== null) {
        window.clearInterval(uploadTimer.current)
        uploadTimer.current = null
      }
    }, stepMs)
  }

  function removeImage() {
    if (uploadTimer.current !== null) {
      window.clearInterval(uploadTimer.current)
      uploadTimer.current = null
    }

    if (imageSrc.current !== null) {
      URL.revokeObjectURL(imageSrc.current)
      imageSrc.current = null
    }

    setImage(null)
    setImageProgress(0)
    setImageRate(0)
  }

  const generated = useMemo(() => freeSlug(richTextToSlug(title), TAKEN), [title])
  const shown = slugTouched ? slug : generated

  return (
    <>
      <ConsoleHeader
        actions={
          <>
            <InputGroup className="w-md font-mono">
              <InputGroupInput
                aria-label="Identificador"
                id="test-slug"
                onChange={(event) => {
                  setSlugTouched(true)
                  setSlug(event.target.value)
                }}
                placeholder="serum-de-vitamina-c"
                spellCheck={false}
                value={shown}
              />
              <InputGroupAddon>
                <InputGroupText>septima.maugp.com/catalogo/</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
            <Button onClick={() => setPreviewOpen(true)} variant="outline">
              <EyeIcon />
              Vista previa
            </Button>
            <Button>Guardar cambios</Button>
          </>
        }
        crumbs={[{ label: 'Texto enriquecido' }]}
        title="Texto enriquecido"
      />

      <div className="grid flex-1 items-start gap-8 px-4 pb-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-6">
          <Field>
            <FieldLabel htmlFor="test-title">Título</FieldLabel>
            {mounted ? (
              <RichTextEditor
                ariaLabel="Título de prueba"
                defaultValue={title}
                onChange={setTitle}
                placeholder="Sérum de vitamina C"
                profile="title"
              />
            ) : (
              <EditorPlaceholder label="Cargando el editor…" />
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="test-body">Descripción</FieldLabel>
            {mounted ? (
              <RichTextEditor
                ariaLabel="Descripción de prueba"
                defaultValue={body}
                onChange={setBody}
                placeholder="Antioxidante de uso diario"
              />
            ) : (
              <EditorPlaceholder label="Cargando el editor…" />
            )}
          </Field>
        </div>

        <aside className="flex flex-col gap-8 lg:sticky lg:top-4">
          <section className="flex flex-col gap-4">
            <h2 className="font-medium text-base">Publicación</h2>

            <Field>
              <FieldLabel htmlFor="test-status">Estado</FieldLabel>
              <Select
                items={STATUS_ITEMS}
                onValueChange={(value) => {
                  const chosen = STATUS_ITEMS.find((item) => item.value === value)

                  if (chosen) {
                    setStatus(chosen.value)
                  }
                }}
                value={status}
              >
                <SelectTrigger className="w-full" id="test-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectPopup>
                  {STATUS_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
            </Field>
          </section>

          <section className="flex flex-col gap-3 border-border border-t pt-6">
            <h2 className="font-medium text-base">Resumen</h2>
            <Textarea
              aria-label="Resumen"
              id="test-summary"
              maxLength={SUMMARY_LIMIT}
              onChange={(event) => setSummary(event.target.value)}
              placeholder="Antioxidante para uso diario"
              rows={3}
              value={summary}
            />
            <span className="self-end text-muted-foreground text-xs tabular-nums">
              {summary.length}/{SUMMARY_LIMIT}
            </span>
          </section>

          <section className="flex flex-col gap-3 border-border border-t pt-6">
            <div className="flex min-h-7 items-center justify-between gap-2 sm:min-h-6">
              <h2 className="font-medium text-base">Imagen destacada</h2>
              {image && imageProgress >= 1 ? (
                <Button onClick={openImagePicker} size="xs" variant="ghost">
                  Reemplazar
                </Button>
              ) : null}
            </div>
            <DitherUpload
              accept="image/*"
              className="max-w-none"
              file={image}
              maxSize={5_000_000}
              onFiles={pickImage}
              onRemove={removeImage}
              progress={imageProgress}
              rate={imageRate}
            />
          </section>
        </aside>
      </div>

      <Dialog onOpenChange={setPreviewOpen} open={previewOpen}>
        <DialogPopup className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Cómo se ve publicado</DialogTitle>
            <DialogDescription>La tarjeta del catálogo con este contenido.</DialogDescription>
          </DialogHeader>
          <DialogPanel>
            <div className="rounded-lg bg-brand-beige/40 p-4">
              {richTextIsEmpty(title) ? (
                <RichTextView
                  className="font-heading text-lg text-muted-foreground"
                  profile="title"
                  value={placeholderValue('Sin título')}
                />
              ) : (
                <RichTextView className="font-heading text-lg" profile="title" value={title} />
              )}
              {richTextIsEmpty(body) ? (
                <RichTextView
                  className="mt-2 text-muted-foreground"
                  value={placeholderValue('Sin descripción')}
                />
              ) : (
                <RichTextView className="mt-2" value={body} />
              )}
              {summary === '' ? null : (
                <p className="mt-3 text-muted-foreground text-xs">{summary}</p>
              )}
            </div>
          </DialogPanel>
          <DialogFooter>
            <Button onClick={() => setPreviewOpen(false)} variant="outline">
              Cerrar
            </Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </>
  )
}

/**
 * El selector de archivos vive dentro del componente, así que el botón de la
 * sección lo abre desde afuera.
 */
function openImagePicker() {
  document
    .querySelector<HTMLInputElement>('[data-slot="dither-upload"] input[type="file"]')
    ?.click()
}

/**
 * Un documento de una línea para el vacío: se dibuja con el mismo renderer que
 * el texto real, así el esqueleto tiene exactamente la misma altura y nada
 * salta al escribir la primera letra.
 */
function placeholderValue(text: string): RichTextValue {
  return [{ type: 'p', children: [{ text }] }]
}

function EditorPlaceholder({ label }: { label: string }) {
  return (
    <div className="rounded-lg border border-input border-dashed px-3 py-6 text-center text-muted-foreground text-sm">
      {label}
    </div>
  )
}
