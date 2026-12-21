import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { AUTH_PRIMARY_BUTTON, AuthBackdrop } from '#/components/AuthShell.tsx'
import { Alert, AlertDescription } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '#/components/ui/card.tsx'
import { Input } from '#/components/ui/input.tsx'
import { requestPasswordReset } from '#/lib/session'

export const Route = createFileRoute('/auth/password/recovery')({
  head: () => ({ meta: [{ title: 'Recuperar contraseña · Séptima Beauty Clinic' }] }),
  component: RecoveryPage,
})

/**
 * El mensaje es el mismo exista o no la cuenta: así el formulario no sirve para
 * averiguar qué correos están registrados.
 */
const SENT_MESSAGE = 'Si el correo está registrado, te enviamos las instrucciones.'

function RecoveryPage() {
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    setMessage(null)

    const result = await requestPasswordReset({
      data: { email: String(form.get('email') ?? '') },
    })

    setPending(false)

    if (result.ok) {
      setMessage(SENT_MESSAGE)
      return
    }

    setError(result.message ?? 'No pudimos enviar el correo.')
  }

  return (
    <div className="relative isolate flex min-h-svh flex-col items-center justify-center overflow-hidden p-6 md:p-10">
      <AuthBackdrop />
      <div className="w-full max-w-sm">
        <Card className="rounded-[2rem] border-0 shadow-[0_30px_80px_-40px] shadow-brand-gold/40">
          <CardHeader>
            <CardTitle>Recuperar contraseña</CardTitle>
            <CardDescription>
              Escribí tu correo y te mandamos un enlace para definir una nueva.
            </CardDescription>
          </CardHeader>
          <CardPanel>
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                void handleSubmit(event)
              }}
            >
              <label className="flex flex-col gap-2 font-medium text-sm" htmlFor="email">
                Correo
                <Input id="email" name="email" type="email" autoComplete="email" required />
              </label>

              {message ? (
                <Alert variant="info">
                  <AlertDescription>{message}</AlertDescription>
                </Alert>
              ) : null}

              {error ? (
                <Alert variant="error">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <Button className={AUTH_PRIMARY_BUTTON} type="submit" loading={pending}>
                Enviar enlace
              </Button>

              <Link
                to="/auth/signin"
                className="self-start text-muted-foreground text-xs underline-offset-4 hover:text-foreground hover:underline"
              >
                Volver a iniciar sesión
              </Link>
            </form>
          </CardPanel>
        </Card>
      </div>
    </div>
  )
}
