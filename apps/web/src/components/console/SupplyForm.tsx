import { useState } from 'react'
import type { Supply } from '@septima/shared'
import { CircleAlertIcon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import QuantityField from '#/components/console/QuantityField.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { DrawerFooter, DrawerPanel } from '#/components/ui/drawer.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { createSupply, updateSupply } from '#/lib/console.ts'
import type { ConsoleResult } from '#/lib/console.ts'

/** Los datos de un insumo. La existencia solo se pide al crear, después cambia con movimientos. */
export default function SupplyForm({
  supply,
  canSave,
  onSaved,
}: {
  supply: Supply | null
  canSave: boolean
  onSaved: (supply: Supply, message: string) => void
}) {
  const [name, setName] = useState(supply?.name ?? '')
  const [unit, setUnit] = useState(supply?.unit ?? '')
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

    if (minStock === null || initialStock === null) {
      return
    }

    const fields = { name: name.trim(), unit: unit.trim(), minStock }

    void (supply
      ? save(updateSupply({ data: { id: supply.id, fields } }), 'Insumo actualizado')
      : save(createSupply({ data: { ...fields, initialStock } }), 'Insumo registrado'))
  }

  return (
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
          <FieldLabel htmlFor="supply-unit">Unidad de medida</FieldLabel>
          <Input
            autoComplete="off"
            disabled={!canSave}
            id="supply-unit"
            maxLength={30}
            onChange={(event) => setUnit(event.target.value)}
            placeholder="ml, g, unidades"
            required
            type="text"
            value={unit}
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
          <ActionButton disabled={error === 'duplicate_supply'} loading={pending} type="submit">
            {supply ? 'Guardar cambios' : 'Registrar insumo'}
          </ActionButton>
        </DrawerFooter>
      ) : null}
    </form>
  )
}
