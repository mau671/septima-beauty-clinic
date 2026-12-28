'use client'

import { getLinkAttributes } from '@platejs/link'
import type { PlateElementProps, PlateLeafProps } from 'platejs/react'
import { PlateElement, PlateLeaf, useEditorRef } from 'platejs/react'

/**
 * Cómo se ve cada nodo del texto enriquecido, escrito sobre los componentes de
 * coss: los elementos son `PlateElement` con la etiqueta que les toca y las
 * marcas son `PlateLeaf`.
 *
 * Los colores se guardan por nombre y la clase se resuelve acá, así el
 * documento no lleva valores de color y el modo oscuro sigue funcionando.
 */
const COLOR_CLASS: Record<string, string> = {
  gold: 'text-brand-gold dark:text-brand-gold-light',
  muted: 'text-muted-foreground',
  destructive: 'text-destructive',
}

export function ParagraphElement({ children, ...props }: PlateElementProps) {
  return (
    <PlateElement as="p" className="my-1.5 first:mt-0 last:mb-0" {...props}>
      {children}
    </PlateElement>
  )
}

export function HeadingTwoElement({ children, ...props }: PlateElementProps) {
  return (
    <PlateElement
      as="h2"
      className="mt-5 mb-2 font-heading font-semibold text-lg tracking-tight first:mt-0"
      {...props}
    >
      {children}
    </PlateElement>
  )
}

export function HeadingThreeElement({ children, ...props }: PlateElementProps) {
  return (
    <PlateElement as="h3" className="mt-4 mb-1.5 font-medium text-base first:mt-0" {...props}>
      {children}
    </PlateElement>
  )
}

export function BlockquoteElement({ children, ...props }: PlateElementProps) {
  return (
    <PlateElement
      as="blockquote"
      className="my-2 border-brand-gold border-s-2 ps-4 text-muted-foreground italic first:mt-0 last:mb-0"
      {...props}
    >
      {children}
    </PlateElement>
  )
}

export function LinkElement({ children, ...props }: PlateElementProps) {
  const editor = useEditorRef()
  const url = typeof props.element.url === 'string' ? props.element.url : ''
  const attributes = url === '' ? {} : getLinkAttributes(editor, { ...props.element, url })

  return (
    <PlateElement
      as="a"
      {...attributes}
      className="text-brand-gold underline underline-offset-2 hover:text-brand-gold-dark"
      {...props}
    >
      {children}
    </PlateElement>
  )
}

export function BoldLeaf({ children, ...props }: PlateLeafProps) {
  return (
    <PlateLeaf as="strong" className="font-semibold" {...props}>
      {children}
    </PlateLeaf>
  )
}

export function ItalicLeaf({ children, ...props }: PlateLeafProps) {
  return (
    <PlateLeaf as="em" {...props}>
      {children}
    </PlateLeaf>
  )
}

export function UnderlineLeaf({ children, ...props }: PlateLeafProps) {
  return (
    <PlateLeaf as="u" {...props}>
      {children}
    </PlateLeaf>
  )
}

export function StrikethroughLeaf({ children, ...props }: PlateLeafProps) {
  return (
    <PlateLeaf as="s" {...props}>
      {children}
    </PlateLeaf>
  )
}

export function CodeLeaf({ children, ...props }: PlateLeafProps) {
  return (
    <PlateLeaf
      as="code"
      className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[0.85em]"
      {...props}
    >
      {children}
    </PlateLeaf>
  )
}

export function ColorLeaf({ children, leaf, ...props }: PlateLeafProps) {
  const color = leaf.color
  const className = typeof color === 'string' ? COLOR_CLASS[color] : undefined

  return (
    <PlateLeaf className={className} leaf={leaf} {...props}>
      {children}
    </PlateLeaf>
  )
}
