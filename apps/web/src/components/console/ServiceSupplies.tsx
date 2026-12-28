import { MAX_SERVICE_SUPPLIES } from '@septima/shared'
import type { ServiceSupplyItem, Supply } from '@septima/shared'
import { XIcon } from 'lucide-react'
import QuantityField from '#/components/console/QuantityField.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { supplyLabel } from '#/lib/console-copy.ts'

/** Los insumos que gasta un servicio cada vez que se atiende. */
export default function ServiceSupplies({
  items,
  options,
  disabled,
  onChange,
}: {
  items: Array<ServiceSupplyItem>
  options: Array<Supply>
  disabled: boolean
  onChange: (items: Array<ServiceSupplyItem>) => void
}) {
  const chosenIds = new Set(items.map((item) => item.supplyId))
  const choices = options
    .filter((option) => !chosenIds.has(option.id))
    .map((option) => ({ value: option.id, label: `${supplyLabel(option)} (${option.unit})` }))

  function addSupply(id: string | null) {
    const added = options.find((option) => option.id === id)

    if (added) {
      const { id: supplyId, name, brand, unit } = added

      onChange([...items, { supplyId, name, brand, unit, quantity: 1 }])
    }
  }

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-medium text-sm">Insumos que usa por cita</legend>
      {items.length === 0 ? (
        <p className="text-muted-foreground text-sm">Este servicio no descuenta insumos.</p>
      ) : null}
      {items.map((item) => (
        <div className="flex items-end gap-2" key={item.supplyId}>
          <div className="min-w-0 flex-1">
            <QuantityField
              disabled={disabled}
              id={`service-supply-${item.supplyId}`}
              label={`${supplyLabel(item)} (${item.unit})`}
              min={1}
              onChange={(quantity) =>
                onChange(
                  items.map((other) =>
                    other.supplyId === item.supplyId
                      ? { ...other, quantity: quantity ?? 0 }
                      : other,
                  ),
                )
              }
              value={item.quantity || null}
            />
          </div>
          <Button
            aria-label={`Quitar ${supplyLabel(item)}`}
            disabled={disabled}
            onClick={() => onChange(items.filter((other) => other.supplyId !== item.supplyId))}
            size="icon"
            type="button"
            variant="ghost"
          >
            <XIcon />
          </Button>
        </div>
      ))}
      {!disabled && choices.length > 0 && items.length < MAX_SERVICE_SUPPLIES ? (
        <Select items={choices} onValueChange={addSupply} value={null}>
          <SelectTrigger aria-label="Agregar un insumo">
            <SelectValue placeholder="Agregar un insumo" />
          </SelectTrigger>
          <SelectPopup>
            {choices.map((choice) => (
              <SelectItem key={choice.value} value={choice.value}>
                {choice.label}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
      ) : null}
    </fieldset>
  )
}
