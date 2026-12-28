import slugify from '@sindresorhus/slugify'
import { richTextToPlainText } from './rich-text.ts'
import type { RichTextValue } from './rich-text.ts'

/**
 * Los slugs del catálogo. Se generan del texto plano del título y se pueden
 * editar, así que acá viven solo las reglas: qué caracteres sobreviven, cuánto
 * miden y cómo se resuelve un choque.
 *
 * `@sindresorhus/slugify` translitera los acentos, que es lo que hace falta con
 * los nombres en español, y descarta el resto de los signos.
 */

export const SLUG_MAX_LENGTH = 80

/** El texto como slug: minúsculas, palabras separadas por guiones. */
export function toSlug(text: string): string {
  return slugify(text.replaceAll(/\s+/g, ' ').trim(), { decamelize: false })
    .slice(0, SLUG_MAX_LENGTH)
    .replaceAll(/-+$/g, '')
}

/** El slug de un título enriquecido, que es el caso normal en el panel. */
export function richTextToSlug(value: RichTextValue): string {
  return toSlug(richTextToPlainText(value))
}

/**
 * El primer slug libre a partir de una base. Los que ya están tomados se
 * reciben como lista y no como consulta: quien llama sabe de dónde sacarlos.
 */
export function freeSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken)

  if (base === '') {
    return ''
  }

  if (!used.has(base)) {
    return base
  }

  for (let counter = 2; counter <= 1000; counter += 1) {
    const suffix = `-${counter}`
    const head = base.slice(0, SLUG_MAX_LENGTH - suffix.length).replaceAll(/-+$/g, '')
    const candidate = `${head}${suffix}`

    if (!used.has(candidate)) {
      return candidate
    }
  }

  return base
}
