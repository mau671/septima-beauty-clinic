'use client'

import {
  BlockquotePlugin,
  BoldPlugin,
  CodePlugin,
  H2Plugin,
  H3Plugin,
  ItalicPlugin,
  StrikethroughPlugin,
  UnderlinePlugin,
} from '@platejs/basic-nodes/react'
import { LinkPlugin } from '@platejs/link/react'
import { ParagraphPlugin, createPlatePlugin } from 'platejs/react'
import {
  BlockquoteElement,
  BoldLeaf,
  CodeLeaf,
  ColorLeaf,
  HeadingThreeElement,
  HeadingTwoElement,
  ItalicLeaf,
  LinkElement,
  ParagraphElement,
  StrikethroughLeaf,
  UnderlineLeaf,
} from './nodes.tsx'

/**
 * Los plugins del editor. Se usan los paquetes headless de Plate y la interfaz
 * la escribimos nosotros con coss, que es la regla del repo: ningún componente
 * de shadcn entra por acá.
 *
 * El color es un plugin propio y no el de `basic-styles` porque aquel guarda
 * valores de CSS: acá la marca lleva el nombre del token, que es lo que el
 * schema acepta y lo que el renderer sabe traducir.
 */
export const ColorPlugin = createPlatePlugin({
  key: 'color',
  node: { isLeaf: true },
}).withComponent(ColorLeaf)

/** El mapa que Plate usa para dibujar cada nodo y cada marca. */
export const RICH_TEXT_COMPONENTS = {
  [ParagraphPlugin.key]: ParagraphElement,
  [H2Plugin.key]: HeadingTwoElement,
  [H3Plugin.key]: HeadingThreeElement,
  [BlockquotePlugin.key]: BlockquoteElement,
  [LinkPlugin.key]: LinkElement,
  [BoldPlugin.key]: BoldLeaf,
  [ItalicPlugin.key]: ItalicLeaf,
  [UnderlinePlugin.key]: UnderlineLeaf,
  [StrikethroughPlugin.key]: StrikethroughLeaf,
  [CodePlugin.key]: CodeLeaf,
  [ColorPlugin.key]: ColorLeaf,
}

const MARK_PLUGINS = [
  ParagraphPlugin,
  BoldPlugin,
  ItalicPlugin,
  UnderlinePlugin,
  StrikethroughPlugin,
  CodePlugin,
  ColorPlugin,
]

/** Un título es un párrafo con marcas: sin listas, sin enlaces, sin bloques. */
export const richTextTitlePlugins = [...MARK_PLUGINS]

/** Un cuerpo suma los títulos cortos, la cita y los enlaces. */
export const richTextBodyPlugins = [
  ...MARK_PLUGINS,
  H2Plugin,
  H3Plugin,
  BlockquotePlugin,
  LinkPlugin,
]
