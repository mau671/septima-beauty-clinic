import { Button } from '#/components/ui/button.tsx'
import type { ButtonProps } from '#/components/ui/button.tsx'
import { cn } from '#/lib/utils.ts'

// Mientras carga conserva su color, porque ahí el texto se oculta detrás del indicador.
const DISABLED_STYLE =
  'not-data-loading:disabled:border-border not-data-loading:disabled:bg-secondary not-data-loading:disabled:text-muted-foreground'

export default function ActionButton({ className, ...props }: ButtonProps) {
  return <Button className={cn(DISABLED_STYLE, className)} {...props} />
}
