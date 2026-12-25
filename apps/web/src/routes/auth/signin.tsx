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
import { PasswordInput } from '#/components/PasswordInput.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import { signIn } from '#/lib/session'

export const Route = createFileRoute('/auth/signin')({
  beforeLoad: ({ context }) => {
    if (context.session) {
      throw redirect({ to: '/console' })
    }
  },
  head: () => ({ meta: [{ title: 'Iniciar sesión · Séptima Beauty Clinic' }] }),
  component: SignInPage,
})

function SignInPage() {
  const router = useRouter()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)
    setPending(true)
    setError(null)

    const result = await signIn({
      data: {
        email: String(form.get('email') ?? ''),
        password: String(form.get('password') ?? ''),
      },
    })

    setPending(false)

    if (!result.ok) {
      setError(result.message ?? 'No pudimos iniciar sesión.')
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
              Hola de nuevo
            </h1>
            <p className="text-balance text-muted-foreground">
              Entra a tu cuenta de Séptima Beauty Clinic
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
          </Field>

          <Field>
            <div className="flex w-full items-center">
              <FieldLabel htmlFor="password">Contraseña</FieldLabel>
              <Link
                to="/auth/password/recovery"
                className="ml-auto text-sm underline-offset-2 hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </Field>

          {error ? (
            <Alert variant="error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <Field>
            <Button className={AUTH_PRIMARY_BUTTON} type="submit" loading={pending}>
              Iniciar sesión
            </Button>
          </Field>

          <AuthFieldSeparator>O continúa con</AuthFieldSeparator>

          <AuthGoogleButton label="Iniciar sesión con Google" />

          <AuthNote className="text-center">
            ¿No tienes cuenta? <Link to="/auth/signup">Regístrate</Link>
          </AuthNote>
        </AuthFieldGroup>
      </form>
    </AuthShell>
  )
}
