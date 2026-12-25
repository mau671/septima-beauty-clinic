import { useState } from 'react'
import { Link, createFileRoute, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import AuthShell, {
  AUTH_PRIMARY_BUTTON,
  AuthFieldGroup,
  AuthFieldSeparator,
  AuthGoogleButton,
  AuthNote,
} from '#/components/AuthShell.tsx'
import { Alert, AlertDescription } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Field, FieldDescription, FieldLabel } from '#/components/ui/field.tsx'
import { PasswordInput } from '#/components/PasswordInput.tsx'
import { Input } from '#/components/ui/input.tsx'
import { signUp } from '#/lib/session'

export const Route = createFileRoute('/auth/signup')({
  beforeLoad: ({ context }) => {
    if (context.session) {
      throw redirect({ to: '/console' })
    }
  },
  head: () => ({ meta: [{ title: 'Crear cuenta · Séptima Beauty Clinic' }] }),
  component: SignUpPage,
})

function SignUpPage() {
  const router = useRouter()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') ?? '')
    const confirmation = String(form.get('confirm-password') ?? '')

    setError(null)

    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setPending(true)

    const result = await signUp({
      data: { email: String(form.get('email') ?? ''), password },
    })

    setPending(false)

    if (!result.ok) {
      setError(result.message ?? 'No pudimos crear la cuenta.')
      return
    }

    await router.invalidate()
    await navigate({ to: '/console' })
  }

  return (
    <AuthShell>
      <form
        className="p-6 md:p-8"
        onSubmit={(event) => {
          void handleSubmit(event)
        }}
      >
        <AuthFieldGroup>
          <div className="flex flex-col items-center gap-2 text-center">
            <h1 className="font-heading font-semibold text-3xl text-brand-ink-strong tracking-tight dark:text-foreground">
              Crea tu cuenta
            </h1>
            <p className="text-balance text-muted-foreground">
              Escribe tu correo para crear la cuenta
            </p>
          </div>

          <Field>
            <FieldLabel htmlFor="email">Correo</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="tu@correo.com"
              autoComplete="email"
              required
            />
            <FieldDescription>
              Lo usamos para contactarte y no lo compartimos con nadie más.
            </FieldDescription>
          </Field>

          <Field>
            <Field className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="password">Contraseña</FieldLabel>
                <PasswordInput
                  id="password"
                  name="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="confirm-password">Confirmar contraseña</FieldLabel>
                <PasswordInput
                  id="confirm-password"
                  name="confirm-password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </Field>
            </Field>
            <FieldDescription>Debe tener al menos 8 caracteres.</FieldDescription>
          </Field>

          {error ? (
            <Alert variant="error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <Field>
            <Button className={AUTH_PRIMARY_BUTTON} type="submit" loading={pending}>
              Crear cuenta
            </Button>
          </Field>

          <AuthFieldSeparator>O continúa con</AuthFieldSeparator>

          <AuthGoogleButton label="Registrarse con Google" />

          <AuthNote className="text-center">
            ¿Ya tienes cuenta? <Link to="/auth/signin">Inicia sesión</Link>
          </AuthNote>
        </AuthFieldGroup>
      </form>
    </AuthShell>
  )
}
