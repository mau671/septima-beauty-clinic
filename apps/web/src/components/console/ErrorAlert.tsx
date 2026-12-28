import { CircleAlertIcon } from 'lucide-react'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { errorCopy } from '#/lib/console-copy.ts'

/** El aviso de un error de la API en palabras del panel. Sin código no muestra nada. */
export default function ErrorAlert({
  code,
  children,
}: {
  code: string | null
  children?: React.ReactNode
}) {
  if (!code) {
    return null
  }

  return (
    <Alert variant="error">
      <CircleAlertIcon />
      <AlertTitle>{errorCopy(code)}</AlertTitle>
      {children}
    </Alert>
  )
}
