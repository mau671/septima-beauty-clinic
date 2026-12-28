import type { Supplier } from '@septima/shared'
import { PencilIcon, PlusIcon } from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'

/** El proveedor de un insumo, con su contacto a la vista. */
export default function SupplierField({
  suppliers,
  supplierId,
  disabled,
  onChange,
  onEdit,
}: {
  suppliers: Array<Supplier>
  supplierId: string | null
  disabled: boolean
  onChange: (supplierId: string | null) => void
  onEdit: (supplier: Supplier | 'new') => void
}) {
  const chosen = suppliers.find((supplier) => supplier.id === supplierId)
  const contact = [chosen?.phone, chosen?.email, chosen?.notes].filter(Boolean)
  const items = [
    { value: null, label: 'Sin proveedor' },
    ...suppliers.map(({ id, name }) => ({ value: id, label: name })),
  ]

  return (
    <Field>
      <FieldLabel htmlFor="supply-supplier">Proveedor</FieldLabel>
      <Select disabled={disabled} items={items} onValueChange={onChange} value={supplierId}>
        <SelectTrigger id="supply-supplier">
          <SelectValue />
        </SelectTrigger>
        <SelectPopup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectPopup>
      </Select>
      {contact.length > 0 ? (
        <p className="whitespace-pre-line break-words text-muted-foreground text-sm">
          {contact.join('\n')}
        </p>
      ) : null}
      {disabled ? null : (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => onEdit('new')} size="sm" type="button" variant="outline">
            <PlusIcon />
            Nuevo proveedor
          </Button>
          {chosen ? (
            <Button onClick={() => onEdit(chosen)} size="sm" type="button" variant="ghost">
              <PencilIcon />
              Editar proveedor
            </Button>
          ) : null}
        </div>
      )}
    </Field>
  )
}
