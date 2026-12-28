import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'

/** Sube o baja un elemento de una lista y devuelve la lista ya ordenada. */
export default function MoveButtons<Item>({
  items,
  index,
  name,
  disabled = false,
  onChange,
}: {
  items: Array<Item>
  index: number
  name: string
  disabled?: boolean
  onChange: (items: Array<Item>) => void
}) {
  function moveTo(target: number) {
    const next = [...items]
    next.splice(target, 0, ...next.splice(index, 1))
    onChange(next)
  }

  return (
    <>
      <Button
        aria-label={`Subir ${name}`}
        disabled={disabled || index === 0}
        onClick={() => moveTo(index - 1)}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <ArrowUpIcon />
      </Button>
      <Button
        aria-label={`Bajar ${name}`}
        disabled={disabled || index === items.length - 1}
        onClick={() => moveTo(index + 1)}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <ArrowDownIcon />
      </Button>
    </>
  )
}
