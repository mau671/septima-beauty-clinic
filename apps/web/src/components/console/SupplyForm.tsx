import { useState } from 'react'
import { MEASURE_UNITS } from '@septima/shared'
import type { MeasureUnit, Supplier, Supply } from '@septima/shared'
import ActionButton from '#/components/console/ActionButton.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import OptionSelect from '#/components/console/OptionSelect.tsx'
import QuantityField from '#/components/console/QuantityField.tsx'
import SupplierDialog from '#/components/console/SupplierDialog.tsx'
import SupplierField from '#/components/console/SupplierField.tsx'
import { TextField } from '#/components/console/TextField.tsx'
import { Button } from '#/components/ui/button.tsx'
import { DrawerFooter, DrawerPanel } from '#/components/ui/drawer.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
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
          <TextField
            label="Nombre"
            disabled={!canSave}
            id="supply-name"
            maxLength={120}
            onChange={(value) => {
              setName(value)
              setError(null)
            }}
            required
            value={name}
          />
          <TextField
            label="Marca"
            disabled={!canSave}
            id="supply-brand"
            maxLength={80}
            onChange={(value) => {
              setBrand(value)
              setError(null)
            }}
            placeholder="Opcional"
            value={brand}
          />
          <SupplierField
            disabled={!canSave}
            onChange={setSupplierId}
            onEdit={setEditingSupplier}
            supplierId={supplierId}
            suppliers={suppliers}
          />
          <Field>
            <FieldLabel htmlFor="supply-unit">Unidad de medida</FieldLabel>
            <OptionSelect
              disabled={!canSave}
              items={UNIT_ITEMS}
              onValueChange={setUnit}
              value={unit}
              id="supply-unit"
              placeholder={supply ? `Antes decía "${supply.unit}"` : 'Elige una unidad'}
            />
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
          <ErrorAlert code={error} />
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
