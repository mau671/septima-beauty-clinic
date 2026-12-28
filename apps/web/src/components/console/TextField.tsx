import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import type { InputProps } from '#/components/ui/input.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import type { TextareaProps } from '#/components/ui/textarea.tsx'

type TextProps<Props> = Omit<Props, 'id' | 'onChange' | 'value'> & {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}

export function TextField({ id, label, onChange, ...props }: TextProps<InputProps>) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        autoComplete="off"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        type="text"
        {...props}
      />
    </Field>
  )
}

export function TextAreaField({ id, label, onChange, ...props }: TextProps<TextareaProps>) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea id={id} onChange={(event) => onChange(event.target.value)} {...props} />
    </Field>
  )
}
