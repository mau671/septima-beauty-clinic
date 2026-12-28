import { useState } from 'react'
import { MEASURE_UNITS } from '@septima/shared'
import type { MeasureUnit, Supplier, Supply } from '@septima/shared'
import { CircleAlertIcon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import QuantityField from '#/components/console/QuantityField.tsx'
import SupplierDialog from '#/components/console/SupplierDialog.tsx'
import SupplierField from '#/components/console/SupplierField.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { DrawerFooter, DrawerPanel } from '#/components/ui/drawer.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { createSupply, updateSupply } from '#/lib/console.ts'
import type { ConsoleResult } from '#/lib/console.ts'

const UNIT_ITEMS = MEASURE_UNITS.map((value) => ({ value, label: value }))

/** Los datos de un insumo. La existencia solo se pide al crear, después cambia con movimientos. */
export default function SupplyForm({
  supply,
  suppliers,
  canSave,
  onSaved,
}: {
  supply: Supply | null
  suppliers: Array<Supplier>
  canSave: boolean
  onSaved: (supply: Supply, message: string) => void
}) {
  const [name, setName] = useState(supply?.name ?? '')
  const [brand, setBrand] = useState(supply?.brand ?? '')
  const [supplierId, setSupplierId] = useState(supply?.supplierId ?? null)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | 'new' | null>(null)
  const [unit, setUnit] = useState<MeasureUnit | null>(
    MEASURE_UNITS.find((value) => value === supply?.unit) ?? null,
  )
  const [initialStock, setInitialStock] = useState<number | null>(0)
  const [minStock, setMinStock] = useState<number | null>(supply?.minStock ?? 0)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function save(request: Promise<ConsoleResult<Supply>>, message: string) {
    setPending(true)
    setError(null)

    try {
      const result = await request

      if (result.ok) {
        onSaved(result.data, message)
      } else {
        setError(result.error)
      }
    } catch {
      setError('offline')
    } finally {
      setPending(false)
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (minStock === null || initialStock === null || unit === null) {
      return
    }

    const fields = {
      name: name.trim(),
      brand: brand.trim() || null,
      supplierId,
      unit,
      minStock,
    }

    void (supply
      ? save(updateSupply({ data: { id: supply.id, fields } }), 'Insumo actualizado')
      : save(createSupply({ data: { ...fields, initialStock } }), 'Insumo registrado'))
  }

  return (
    <>
      <form className="contents" onSubmit={handleSubmit}>
        <DrawerPanel className="grid gap-5">
          <Field>
            <FieldLabel htmlFor="supply-name">Nombre</FieldLabel>
            <Input
              autoComplete="off"
              disabled={!canSave}
              id="supply-name"
              maxLength={120}
              onChange={(event) => {
                setName(event.target.value)
                setError(null)
              }}
              required
              type="text"
              value={name}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="supply-brand">Marca</FieldLabel>
            <Input
              autoComplete="off"
              disabled={!canSave}
              id="supply-brand"
              maxLength={80}
              onChange={(event) => {
                setBrand(event.target.value)
                setError(null)
              }}
              placeholder="Opcional"
              type="text"
              value={brand}
            />
          </Field>
          <SupplierField
            disabled={!canSave}
            onChange={setSupplierId}
            onEdit={setEditingSupplier}
            supplierId={supplierId}
            suppliers={suppliers}
          />
          <Field>
            <FieldLabel htmlFor="supply-unit">Unidad de medida</FieldLabel>
            <Select disabled={!canSave} items={UNIT_ITEMS} onValueChange={setUnit} value={unit}>
              <SelectTrigger id="supply-unit">
                <SelectValue
                  placeholder={supply ? `Antes decía "${supply.unit}"` : 'Elige una unidad'}
                />
              </SelectTrigger>
              <SelectPopup>
                {UNIT_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </Field>
          {supply ? null : (
            <QuantityField
              id="supply-initial"
              label="Existencia inicial"
              onChange={setInitialStock}
              value={initialStock}
            />
          )}
          <QuantityField
            disabled={!canSave}
            id="supply-min"
            label="Stock mínimo"
            onChange={setMinStock}
            value={minStock}
          />
          {error ? (
            <Alert variant="error">
              <CircleAlertIcon />
              <AlertTitle>{errorCopy(error)}</AlertTitle>
            </Alert>
          ) : null}
        </DrawerPanel>
        {canSave ? (
          <DrawerFooter>
            {supply ? (
              <Button
                className="sm:me-auto"
                disabled={pending}
                onClick={() => {
                  void save(
                    updateSupply({ data: { id: supply.id, fields: { active: !supply.active } } }),
                    supply.active ? 'Insumo desactivado' : 'Insumo activado',
                  )
                }}
                type="button"
                variant={supply.active ? 'destructive-outline' : 'outline'}
              >
                {supply.active ? 'Desactivar' : 'Activar'}
              </Button>
            ) : null}
            <ActionButton
              disabled={unit === null || error === 'duplicate_supply'}
              loading={pending}
              type="submit"
            >
              {supply ? 'Guardar cambios' : 'Registrar insumo'}
            </ActionButton>
          </DrawerFooter>
        ) : null}
      </form>
      {/* Va fuera del formulario: si no, guardar el proveedor también enviaría el insumo. */}
      {editingSupplier ? (
        <SupplierDialog
          onClose={() => setEditingSupplier(null)}
          onSaved={(saved) => {
            setSupplierId(saved.id)
            setEditingSupplier(null)
          }}
          supplier={editingSupplier === 'new' ? null : editingSupplier}
        />
      ) : null}
    </>
  )
}
