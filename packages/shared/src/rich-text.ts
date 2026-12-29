import { z } from 'zod'

/**
 * El texto enriquecido del panel. Lo que se guarda es el documento tal como lo
 * produce el editor, y este archivo es el que decide qué se acepta: el schema
 * es el allowlist de nodos y marcas, así que nada que no esté acá llega a la
 * base aunque el editor cambie de versión.
 *
 * Un documento es una lista de bloques. Los textos llevan las marcas como
 * propiedades, que es la forma en que Slate y Plate representan el formato.
 */

/** Los colores de texto. Son nombres de token, nunca valores de color. */
export const RICH_TEXT_COLORS = ['gold', 'muted', 'destructive'] as const
export type RichTextColor = (typeof RICH_TEXT_COLORS)[number]

/** Las marcas de texto que entiende el editor. */
export const RICH_TEXT_MARKS = [
  'bold',
  'italic',
  'underline',
  'strikethrough',
  'code',
  'color',
] as const
export type RichTextMark = (typeof RICH_TEXT_MARKS)[number]

/** Los bloques del cuerpo. Un título solo admite `p`. */
export const RICH_TEXT_BLOCK_TYPES = ['p', 'h2', 'h3', 'blockquote'] as const
export type RichTextBlockType = (typeof RICH_TEXT_BLOCK_TYPES)[number]

export const RICH_TEXT_ELEMENT_TYPES = [...RICH_TEXT_BLOCK_TYPES, 'a'] as const

/** Los topes, para que una fila de D1 no crezca sin control. */
export const RICH_TEXT_LIMITS = { depth: 4, nodes: 400, text: 20_000 } as const

/** Los protocolos que acepta un enlace. Las rutas internas van con `/`. */
const LINK_PATTERN = /^(https?:\/\/|mailto:|\/)/

const linkUrl = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .refine((value) => LINK_PATTERN.test(value), {
    message: 'the link must start with http, https, mailto or /',
  })

const leafSchema = z
  .object({
    text: z.string().max(RICH_TEXT_LIMITS.text),
    bold: z.literal(true).optional(),
    italic: z.literal(true).optional(),
    underline: z.literal(true).optional(),
    strikethrough: z.literal(true).optional(),
    code: z.literal(true).optional(),
    color: z.enum(RICH_TEXT_COLORS).optional(),
  })
  .strict()

export type RichTextLeaf = z.infer<typeof leafSchema>

export type RichTextElement = {
  type: (typeof RICH_TEXT_ELEMENT_TYPES)[number]
  url?: string
  children: Array<RichTextNode>
}

export type RichTextNode = RichTextElement | RichTextLeaf

export type RichTextValue = Array<RichTextNode>

const elementSchema: z.ZodType<RichTextElement> = z.lazy(() =>
  z
    .object({
      type: z.enum(RICH_TEXT_ELEMENT_TYPES),
      url: linkUrl.optional(),
      children: z.array(z.union([elementSchema, leafSchema])).min(1),
    })
    .strict(),
)

const valueSchema = z.array(z.union([elementSchema, leafSchema])).min(1)

function isElement(node: RichTextNode): node is RichTextElement {
  return 'children' in node
}

/** Recorre el documento y devuelve el primer problema de forma o de tamaño. */
function firstProblem(value: RichTextValue, profile: 'body' | 'title'): string | null {
  let nodes = 0

  function walk(list: Array<RichTextNode> | Array<RichTextLeaf>, depth: number): string | null {
    for (const node of list) {
      nodes += 1

      if (nodes > RICH_TEXT_LIMITS.nodes) {
        return `the document goes over ${RICH_TEXT_LIMITS.nodes} nodes`
      }

      if (isElement(node)) {
        if (depth > RICH_TEXT_LIMITS.depth) {
          return `the document nests deeper than ${RICH_TEXT_LIMITS.depth} levels`
        }

        if (node.type === 'a' && !node.url) {
          return 'a link needs a url'
        }

        if (node.type !== 'a' && node.url) {
          return 'only a link carries a url'
        }

        const inner = walk(node.children, depth + 1)

        if (inner) {
          return inner
        }
      }
    }

    return null
  }

  for (const node of value) {
    if (!isElement(node) || node.type === 'a') {
      return 'the document has to start with a block'
    }

    if (profile === 'title' && node.type !== 'p') {
      return 'a title only accepts paragraphs'
    }
  }

  if (profile === 'title' && value.length > 1) {
    return 'a title is a single paragraph'
  }

  return walk(value, 1)
}

/**
 * Un cuerpo de texto: párrafos, títulos cortos, citas, enlaces y las marcas.
 * Es lo que va en una descripción o en el cuerpo de una promoción.
 */
export const richTextBodySchema = valueSchema.superRefine((value, ctx) => {
  const problem = firstProblem(value, 'body')

  if (problem) {
    ctx.addIssue({ code: 'custom', message: problem })
  }
})

export type RichTextBody = z.infer<typeof richTextBodySchema>

/**
 * Un título: un solo párrafo con marcas. Los nombres se usan en el slug, en la
 * tabla y en el PDF, y un título con listas no tiene dónde mostrarse.
 */
export const richTextTitleSchema = valueSchema.superRefine((value, ctx) => {
  const problem = firstProblem(value, 'title')

  if (problem) {
    ctx.addIssue({ code: 'custom', message: problem })
  }
})

export type RichTextTitle = z.infer<typeof richTextTitleSchema>

/** El documento vacío con el que arranca un editor. */
export function emptyRichTextValue(): RichTextValue {
  return [{ type: 'p', children: [{ text: '' }] }]
}

/** Un documento de un solo párrafo, para el texto que vino sin formato. */
export function richTextFromPlainText(text: string): RichTextValue {
  return [{ type: 'p', children: [{ text }] }]
}

/** El texto de un nodo, sin mirar el formato. */
export function richTextNodeToPlainText(node: RichTextNode): string {
  return isElement(node)
    ? node.children.map((child) => richTextNodeToPlainText(child)).join('')
    : node.text
}

/**
 * El texto corrido de un documento, con un salto por bloque. De acá salen el
 * slug, la búsqueda, el resumen de la tabla y el PDF, así que es la versión
 * que se guarda al lado del documento.
 */
export function richTextToPlainText(value: RichTextValue): string {
  return value
    .map((node) => (isElement(node) ? richTextNodeToPlainText(node) : node.text).trim())
    .filter((text) => text.length > 0)
    .join('\n')
}

/** Si el texto del documento, sin contar el formato, mide lo permitido. */
export function richTextFits(value: RichTextValue, max: number, min = 0): boolean {
  const { length } = richTextToPlainText(value)

  return length >= min && length <= max
}

export function richTextIsEmpty(value: RichTextValue): boolean {
  return richTextToPlainText(value).length === 0
}
