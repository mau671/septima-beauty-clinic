import { useState } from 'react'
import { Link, createFileRoute, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import { Alert, AlertDescription } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '#/components/ui/card.tsx'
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
    <div className="mx-auto w-full max-w-sm px-6 py-16">
      <Card>
        <CardHeader>
          <CardTitle>Entrar al panel</CardTitle>
          <CardDescription>Para la propietaria y las colaboradoras del centro.</CardDescription>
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

            <label className="flex flex-col gap-2 font-medium text-sm" htmlFor="password">
              Contraseña
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>

            {error ? (
              <Alert variant="error">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <Button type="submit" loading={pending}>
              Entrar
            </Button>

            <Link
              to="/auth/password/recovery"
              className="self-start text-muted-foreground text-xs underline-offset-4 hover:text-foreground hover:underline"
            >
              Olvidé mi contraseña
            </Link>
          </form>
        </CardPanel>
      </Card>
    </div>
  )
}
