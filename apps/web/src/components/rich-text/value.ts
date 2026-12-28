import type { PlateEditor } from 'platejs/react'
import type { RichTextElement, RichTextNode, RichTextValue } from '@septima/shared'

/**
 * El documento del contrato habla de bloques y marcas, que es lo que dice el
 * schema. Slate lo tipa con sus propios nodos. Las dos formas son la misma, así
 * que la conversión es un estrechamiento explícito en la frontera del editor y
 * no un `any` suelto repartido por los componentes.
 */
type PlateValue = PlateEditor['children']

export function toPlateValue(value: RichTextValue): PlateValue {
  // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- los dos tipos describen el mismo documento
  return value as unknown as PlateValue
}

export function fromPlateValue(value: PlateValue): RichTextValue {
  // oxlint-disable-next-line quality/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- los dos tipos describen el mismo documento
  return clean(value as unknown as RichTextValue)
}

/**
 * Plate numera cada nodo con un `id` propio para sus animaciones. El contrato
 * del documento no lo lleva, así que se descarta al salir del editor: lo que se
 * guarda son bloques y marcas y nada más.
 */
function clean(value: RichTextValue): RichTextValue {
  return value.map((node) => cleanNode(node))
}

function cleanNode(node: RichTextNode): RichTextNode {
  if (!('children' in node)) {
    return node
  }

  const element: RichTextElement = {
    type: node.type,
    children: clean(node.children),
  }

  if (node.url) {
    element.url = node.url
  }

  return element
}
