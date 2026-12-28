'use client'

import { Plate, PlateContent, useEditorSelector, usePlateEditor } from 'platejs/react'
import type { RichTextValue } from '@septima/shared'
import { emptyRichTextValue } from '@septima/shared'
import { cn } from '#/lib/utils.ts'
import { RICH_TEXT_COMPONENTS, richTextBodyPlugins, richTextTitlePlugins } from './plugins.ts'
import RichTextToolbar from './RichTextToolbar.tsx'
import { fromPlateValue, toPlateValue } from './value.ts'

/**
 * El editor de texto enriquecido. Es Plate headless con la interfaz armada
 * sobre coss: no hay ningún componente de shadcn ni de Radix acá.
 *
 * Recibe el documento inicial y avisa cada cambio con el valor tal como se
 * guarda. No valida: eso lo hace `richTextBodySchema` o `richTextTitleSchema`
 * al guardar, que es el único lugar donde el allowlist se aplica de verdad.
 *
 * `title` recorta el editor a un párrafo con marcas, porque un nombre se usa
 * en el slug, en las tablas y en el PDF.
 */
export default function RichTextEditor({
  ariaLabel,
  className,
  defaultValue,
  onChange,
  placeholder,
  profile = 'body',
}: {
  ariaLabel: string
  className?: string
  defaultValue?: RichTextValue
  onChange?: (value: RichTextValue) => void
  placeholder?: string
  profile?: 'body' | 'title'
}) {
  const initial = defaultValue ?? emptyRichTextValue()
  const editor = usePlateEditor({
    components: RICH_TEXT_COMPONENTS,
    plugins: profile === 'title' ? richTextTitlePlugins : richTextBodyPlugins,
    value: toPlateValue(initial),
  })

  return (
    <Plate
      editor={editor}
      onChange={({ value }) => {
        onChange?.(fromPlateValue(value))
      }}
    >
      <div
        className={cn(
          'flex w-full min-w-0 flex-col overflow-hidden rounded-lg border border-input bg-background not-dark:bg-clip-padding text-base shadow-xs/5 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/24 sm:text-sm',
          className,
        )}
      >
        <RichTextToolbar profile={profile} />
        <div className="relative">
          <EditorPlaceholder text={placeholder} />
          <PlateContent
            aria-label={ariaLabel}
            className={cn('px-3 py-2 outline-none', profile === 'title' ? 'min-h-9' : 'min-h-40')}
            onKeyDown={profile === 'title' ? preventNewline : undefined}
          />
        </div>
      </div>
    </Plate>
  )
}

/**
 * El texto de ayuda del primer bloque. Se dibuja sobre el párrafo con la misma
 * caja que el texto, y se apaga leyendo el editor, no un estado propio: así no
 * queda pegado detrás de la primera letra.
 */
function EditorPlaceholder({ text }: { text?: string }) {
  const empty = useEditorSelector(
    (current) => current.children.length === 1 && current.api.isEmpty(current.children[0]),
    [],
  )

  if (!text || !empty) {
    return null
  }

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute start-3 top-2 text-muted-foreground"
    >
      {text}
    </span>
  )
}

/** Un título es una sola línea: la tecla de salto no abre un párrafo nuevo. */
function preventNewline(event: React.KeyboardEvent<HTMLDivElement>) {
  if (event.key === 'Enter') {
    event.preventDefault()
  }
}
