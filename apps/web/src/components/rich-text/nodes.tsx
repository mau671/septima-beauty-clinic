'use client'

import { getLinkAttributes } from '@platejs/link'
import type { PlateElementProps, PlateLeafProps } from 'platejs/react'
import { PlateElement, PlateLeaf, useEditorRef } from 'platejs/react'
import { RICH_TEXT_CLASS, RICH_TEXT_COLOR_CLASS } from './styles.ts'

/**
 * Cómo se ve cada nodo del texto enriquecido, escrito sobre los componentes de
 * coss: los elementos son `PlateElement` con la etiqueta que les toca y las
 * marcas son `PlateLeaf`.
 *
 * Los colores se guardan por nombre y la clase se resuelve acá, así el
 * documento no lleva valores de color y el modo oscuro sigue funcionando.
 */
export function ParagraphElement({ children, ...props }: PlateElementProps) {
  return (
    <PlateElement as="p" className={RICH_TEXT_CLASS.p} {...props}>
      {children}
    </PlateElement>
  )
}

export function HeadingTwoElement({ children, ...props }: PlateElementProps) {
  return (
    <PlateElement as="h2" className={RICH_TEXT_CLASS.h2} {...props}>
      {children}
    </PlateElement>
  )
}

export function HeadingThreeElement({ children, ...props }: PlateElementProps) {
  return (
    <PlateElement as="h3" className={RICH_TEXT_CLASS.h3} {...props}>
      {children}
    </PlateElement>
  )
}

export function BlockquoteElement({ children, ...props }: PlateElementProps) {
  return (
    <PlateElement as="blockquote" className={RICH_TEXT_CLASS.blockquote} {...props}>
      {children}
    </PlateElement>
  )
}

export function LinkElement({ children, ...props }: PlateElementProps) {
  const editor = useEditorRef()
  const url = typeof props.element.url === 'string' ? props.element.url : ''
  const attributes = url === '' ? {} : getLinkAttributes(editor, { ...props.element, url })

  return (
    <PlateElement as="a" {...attributes} className={RICH_TEXT_CLASS.a} {...props}>
      {children}
    </PlateElement>
  )
}

export function BoldLeaf({ children, ...props }: PlateLeafProps) {
  return (
    <PlateLeaf as="strong" className={RICH_TEXT_CLASS.bold} {...props}>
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
    <PlateLeaf as="code" className={RICH_TEXT_CLASS.code} {...props}>
      {children}
    </PlateLeaf>
  )
}

export function ColorLeaf({ children, leaf, ...props }: PlateLeafProps) {
  const color = leaf.color
  const className = typeof color === 'string' ? RICH_TEXT_COLOR_CLASS[color] : undefined

  return (
    <PlateLeaf className={className} leaf={leaf} {...props}>
      {children}
    </PlateLeaf>
  )
}
