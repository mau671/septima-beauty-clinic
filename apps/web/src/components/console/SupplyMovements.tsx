import { useCallback, useEffect, useState } from 'react'
import { todayInCostaRica } from '@septima/shared'
import type { Supply, SupplyMovement, SupplyMovementKind } from '@septima/shared'
import { CircleAlertIcon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import QuantityField from '#/components/console/QuantityField.tsx'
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
import { errorCopy, formatQuantity, shortDate } from '#/lib/console-copy.ts'
import { loadSupplyMovements, recordSupplyMovement } from '#/lib/console.ts'

const KIND_LABELS: Record<SupplyMovementKind, string> = {
  initial: 'Existencia inicial',
  entry: 'Entrada',
  adjustment: 'Ajuste por conteo',
}

const RECORDABLE_KINDS = (['entry', 'adjustment'] as const).map((value) => ({
  value,
  label: KIND_LABELS[value],
}))

/** Registra entradas y conteos de un insumo, y muestra su historial. */
export default function SupplyMovements({
  supply,
  canRecord,
  onRecorded,
}: {
  supply: Supply
  canRecord: boolean
  onRecorded: (supply: Supply, message: string) => void
}) {
  const [kind, setKind] = useState<'entry' | 'adjustment'>('entry')
  const [quantity, setQuantity] = useState<number | null>(null)
  const [savedCount, setSavedCount] = useState(0)
  const [occurredOn, setOccurredOn] = useState(todayInCostaRica)
  const [note, setNote] = useState('')
  const [movements, setMovements] = useState<Array<SupplyMovement>>([])
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const isEntry = kind === 'entry'

  const loadHistory = useCallback(
    (offset: number) =>
      loadSupplyMovements({ data: { id: supply.id, offset } })
        .then((result) => {
          if (result.ok) {
            setMovements((shown) => [...shown.slice(0, offset), ...result.data.movements])
            setTotal(result.data.total)
          } else {
            setError(result.error)
          }
        })
        .catch(() => setError('offline')),
    [supply.id],
  )

  useEffect(() => {
    void loadHistory(0)
  }, [loadHistory])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (quantity === null) {
      return
    }

    setPending(true)
    setError(null)

    try {
      const result = await recordSupplyMovement({
        data: {
          id: supply.id,
          movement: isEntry
            ? { kind: 'entry', quantity, occurredOn, note: note.trim() || null }
            : { kind: 'adjustment', countedStock: quantity, note: note.trim() },
        },
      })

      if (!result.ok) {
        setError(result.error)
        return
      }

      setQuantity(null)
      setSavedCount((count) => count + 1)
      setNote('')
      onRecorded(result.data, isEntry ? 'Entrada registrada' : 'Ajuste registrado')
      await loadHistory(0)
    } catch {
      setError('offline')
    } finally {
      setPending(false)
    }
  }

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        void handleSubmit(event)
      }}
    >
      <DrawerPanel className="grid gap-5">
        {canRecord ? (
          <>
            <Field>
              <FieldLabel>Movimiento</FieldLabel>
              <Select
                items={RECORDABLE_KINDS}
                onValueChange={(value) => {
                  if (value) {
                    setKind(value)
                    setQuantity(null)
                    setError(null)
                  }
                }}
                value={kind}
              >
                <SelectTrigger aria-label="Tipo de movimiento">
                  <SelectValue />
                </SelectTrigger>
                <SelectPopup>
                  {RECORDABLE_KINDS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
            </Field>
            {/* El campo conserva lo escrito mientras tiene el foco, y la llave nueva lo vacía. */}
            <QuantityField
              id="movement-quantity"
              key={`${kind}-${savedCount}`}
              label={`${isEntry ? 'Cantidad que entra' : 'Cantidad contada'} (${supply.unit})`}
              min={isEntry ? 1 : 0}
              onChange={setQuantity}
              value={quantity}
            />
            {isEntry ? (
              <Field>
                <FieldLabel htmlFor="movement-date">Fecha</FieldLabel>
                <Input
                  id="movement-date"
                  max={todayInCostaRica()}
                  onChange={(event) => setOccurredOn(event.target.value)}
                  required
                  type="date"
                  value={occurredOn}
                />
              </Field>
            ) : null}
            <Field>
              <FieldLabel htmlFor="movement-note">{isEntry ? 'Nota' : 'Motivo'}</FieldLabel>
              <Input
                autoComplete="off"
                id="movement-note"
                maxLength={500}
                onChange={(event) => setNote(event.target.value)}
                pattern=".*\S.*"
                required={!isEntry}
                type="text"
                value={note}
              />
            </Field>
          </>
        ) : null}
        {error ? (
          <Alert variant="error">
            <CircleAlertIcon />
            <AlertTitle>{errorCopy(error)}</AlertTitle>
          </Alert>
        ) : null}
        <section className="grid gap-2">
          <h3 className="font-medium text-sm">Historial</h3>
          <ul className="grid list-none divide-y divide-border p-0">
            {movements.map((movement) => (
              <li className="flex justify-between gap-4 py-2 text-sm" key={movement.id}>
                <span className="grid min-w-0">
                  <span>{KIND_LABELS[movement.kind]}</span>
                  <span className="text-muted-foreground text-xs">
                    {/* Con la hora al mediodía, el huso horario no corre la fecha un día. */}
                    {shortDate(`${movement.occurredOn}T12:00`)} · {movement.userName}
                  </span>
                  {movement.note ? (
                    <span className="break-words text-muted-foreground text-xs">
                      {movement.note}
                    </span>
                  ) : null}
                </span>
                <span className="grid shrink-0 text-right tabular-nums">
                  <span className="font-medium">
                    {movement.quantity > 0 ? '+' : ''}
                    {formatQuantity(movement.quantity)}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    Quedan {formatQuantity(movement.stockAfter, supply.unit)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {movements.length < total ? (
            <Button
              onClick={() => {
                void loadHistory(movements.length)
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              Ver anteriores
            </Button>
          ) : null}
        </section>
      </DrawerPanel>
      {canRecord ? (
        <DrawerFooter>
          <ActionButton disabled={error === 'inactive_supply'} loading={pending} type="submit">
            {isEntry ? 'Registrar entrada' : 'Guardar conteo'}
          </ActionButton>
        </DrawerFooter>
      ) : null}
    </form>
  )
}
