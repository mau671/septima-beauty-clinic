import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'

/** Una lista desplegable a partir de sus opciones. */
export default function OptionSelect<Value extends string | null>({
  items,
  value,
  onValueChange,
  disabled,
  placeholder,
  ...trigger
}: {
  items: ReadonlyArray<{ value: Value; label: string }>
  value: Value | null
  onValueChange: (value: Value | null) => void
  disabled?: boolean
  placeholder?: string
  id?: string
  className?: string
  'aria-label'?: string
}) {
  return (
    <Select disabled={disabled} items={items} onValueChange={onValueChange} value={value}>
      <SelectTrigger {...trigger}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectPopup>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  )
}
