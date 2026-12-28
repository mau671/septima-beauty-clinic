import { useState } from 'react'
import { MAX_SUPPLY_QUANTITY } from '@septima/shared'
import { Field, FieldError, FieldLabel } from '#/components/ui/field.tsx'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '#/components/ui/number-field.tsx'
import { formatQuantity } from '#/lib/console-copy.ts'

export default function QuantityField({
  id,
  label,
  value,
  min = 0,
  disabled,
  onChange,
}: {
  id: string
  label: string
  value: number | null
  min?: number
  disabled?: boolean
  onChange: (value: number | null) => void
}) {
  const [submitted, setSubmitted] = useState(false)
  const outOfRange = value !== null && (value < min || value > MAX_SUPPLY_QUANTITY)
  const invalid = outOfRange || (submitted && value === null)

  return (
    <Field
      invalid={invalid}
      onInvalidCapture={(event) => {
        // El aviso del navegador sale lejos del campo, así que se muestra el nuestro.
        event.preventDefault()
        setSubmitted(true)
      }}
    >
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {/* Sin `allowOutOfRange` un cero se cambiaría solo por el mínimo, sin avisar. */}
      <NumberField
        allowOutOfRange
        disabled={disabled}
        format={{ maximumFractionDigits: 0 }}
        id={id}
        locale="es-CR"
        max={MAX_SUPPLY_QUANTITY}
        min={min}
        onValueChange={onChange}
        required
        value={value}
      >
        <NumberFieldGroup>
          <NumberFieldDecrement />
          <NumberFieldInput />
          <NumberFieldIncrement />
        </NumberFieldGroup>
      </NumberField>
      <FieldError match={invalid}>
        Escribe un número entero de {formatQuantity(min)} a {formatQuantity(MAX_SUPPLY_QUANTITY)}.
      </FieldError>
    </Field>
  )
}
