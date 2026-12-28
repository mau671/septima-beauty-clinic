'use client'

import { PlateStatic, createStaticEditor } from 'platejs/static'
import type { RichTextValue } from '@septima/shared'
import { cn } from '#/lib/utils.ts'
import { RICH_TEXT_COMPONENTS, richTextBodyPlugins, richTextTitlePlugins } from './plugins.ts'
import { toPlateValue } from './value.ts'

/**
 * Un documento ya guardado, dibujado sin editor: `PlateStatic` no monta nada
 * interactivo, así que sirve para el catálogo, la landing y cualquier pantalla
 * que solo muestre el texto.
 *
 * Es el mismo mapa de componentes que usa el editor, así lo que se ve al
 * escribir es lo que se ve publicado.
 */
export default function RichTextView({
  className,
  profile = 'body',
  value,
}: {
  className?: string
  profile?: 'body' | 'title'
  value: RichTextValue
}) {
  const editor = createStaticEditor({
    components: RICH_TEXT_COMPONENTS,
    plugins: profile === 'title' ? richTextTitlePlugins : richTextBodyPlugins,
    value: toPlateValue(value),
  })

  return (
    <PlateStatic
      className={cn(profile === 'title' ? 'font-medium' : 'text-sm', className)}
      editor={editor}
    />
  )
}
