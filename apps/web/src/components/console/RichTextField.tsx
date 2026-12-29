import { richTextToPlainText } from '@septima/shared'
import type { RichTextValue } from '@septima/shared'
import RichTextEditor from '#/components/rich-text/RichTextEditor.tsx'
import { cn } from '#/lib/utils.ts'

/** El editor con su etiqueta y la cuenta de lo escrito, porque no corta solo al llegar al máximo. */
export default function RichTextField({
  label,
  value,
  max,
  disabled,
  onChange,
  placeholder,
  profile,
}: {
  label: string
  value: RichTextValue
  max: number
  disabled: boolean
  onChange: (value: RichTextValue) => void
  placeholder?: string
  profile?: 'body' | 'title'
}) {
  const { length } = richTextToPlainText(value)
  const isOver = length > max

  return (
    <div className="grid gap-2">
      <div className="flex justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        <span
          className={cn(
            'tabular-nums',
            isOver ? 'text-destructive-foreground' : 'text-muted-foreground',
          )}
        >
          {isOver ? `Sobran ${length - max} caracteres` : `${length} de ${max}`}
        </span>
      </div>
      <RichTextEditor
        ariaLabel={label}
        className={disabled ? 'pointer-events-none opacity-64' : undefined}
        defaultValue={value}
        onChange={onChange}
        placeholder={placeholder}
        profile={profile}
      />
    </div>
  )
}
