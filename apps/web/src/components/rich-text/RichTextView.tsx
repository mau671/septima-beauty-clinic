import type { RichTextLeaf, RichTextNode, RichTextValue } from '@septima/shared'
import { cn } from '#/lib/utils.ts'
import { RICH_TEXT_CLASS, RICH_TEXT_COLOR_CLASS } from './styles.ts'

/**
 * Un documento ya guardado, dibujado sin cargar el editor: así el sitio público
 * no descarga Plate. Usa las mismas clases, para que se vea como al escribirlo.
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
  return (
    <div className={cn(profile === 'title' ? 'font-medium' : 'text-sm', className)}>
      <Nodes nodes={value} />
    </div>
  )
}

function Nodes({ nodes }: { nodes: Array<RichTextNode> }) {
  // El documento no cambia mientras se muestra, así que la posición alcanza como llave.
  return nodes.map((node, index) => <Node key={index} node={node} />)
}

function Node({ node }: { node: RichTextNode }) {
  if (!('children' in node)) {
    return <Leaf leaf={node} />
  }

  const Tag = node.type
  const isExternal = node.url?.startsWith('http')

  return (
    <Tag
      className={RICH_TEXT_CLASS[Tag]}
      {...(Tag === 'a' && { href: node.url })}
      {...(isExternal && { rel: 'noreferrer', target: '_blank' })}
    >
      <Nodes nodes={node.children} />
    </Tag>
  )
}

function Leaf({ leaf }: { leaf: RichTextLeaf }) {
  let content: React.ReactNode = leaf.text

  if (leaf.code) {
    content = <code className={RICH_TEXT_CLASS.code}>{content}</code>
  }

  if (leaf.strikethrough) {
    content = <s>{content}</s>
  }

  if (leaf.underline) {
    content = <u>{content}</u>
  }

  if (leaf.italic) {
    content = <em>{content}</em>
  }

  if (leaf.bold) {
    content = <strong className={RICH_TEXT_CLASS.bold}>{content}</strong>
  }

  return leaf.color ? <span className={RICH_TEXT_COLOR_CLASS[leaf.color]}>{content}</span> : content
}
