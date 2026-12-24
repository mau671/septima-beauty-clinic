import type { ReactNode } from 'react'
import BrandLogo from '#/components/BrandLogo.tsx'
import { Google } from '#/components/ui/svgs/google.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Card, CardContent } from '#/components/ui/card.tsx'
import { Field } from '#/components/ui/field.tsx'
import { Separator } from '#/components/ui/separator.tsx'
import { cn } from '#/lib/utils.ts'

export const AUTH_PRIMARY_BUTTON =
  'w-full rounded-full border-transparent bg-brand-gold-light text-brand-ink-strong shadow-[0_8px_24px_-12px] shadow-brand-gold/60 hover:bg-brand-beige'

/**
 * Marco común de las pantallas de auth, tomado del bloque login-04 de shadcn:
 * la tarjeta partida en dos, el formulario a la izquierda y el logo a la
 * derecha. Los enlaces de términos todavía no tienen página, así que no
 * llevan a ninguna parte.
 */
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-svh flex-col items-center justify-center overflow-hidden p-6 pb-[calc(--spacing(6)+env(safe-area-inset-bottom,0px))] md:p-10">
      <AuthBackdrop />
      <div className="w-full max-w-sm md:max-w-4xl">
        <div className="flex flex-col gap-6">
          <Card className="overflow-hidden rounded-[2rem] border-0 p-0 shadow-[0_30px_80px_-40px] shadow-brand-gold/40">
            <CardContent className="grid p-0 md:grid-cols-2">
              {children}
              <div className="relative hidden items-center justify-center bg-gradient-to-br from-brand-beige/60 via-brand-blush/50 to-brand-gold-light/60 p-12 md:flex dark:from-brand-gold-dark/25 dark:via-transparent dark:to-brand-gold-dark/15">
                <BrandLogo className="w-full max-w-60" />
              </div>
            </CardContent>
          </Card>
          <AuthNote className="px-6 text-center">
            Al continuar aceptas nuestros <a href="#">Términos del servicio</a> y la{' '}
            <a href="#">Política de privacidad</a>.
          </AuthNote>
        </div>
      </div>
    </div>
  )
}

/**
 * coss no trae `FieldGroup` ni `FieldSeparator`, y sus componentes no se editan:
 * el grupo y el separador con texto se arman acá con el mismo alto y los mismos
 * espacios que el bloque original.
 */
export function AuthFieldGroup({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={cn('flex w-full flex-col gap-7', className)}>{children}</div>
}

export function AuthFieldSeparator({ children }: { children: ReactNode }) {
  return (
    <div className="relative -my-2 h-5 text-sm">
      <Separator className="absolute inset-0 top-1/2" />
      <span className="relative mx-auto block w-fit bg-card px-2 text-muted-foreground">
        {children}
      </span>
    </div>
  )
}

/**
 * El bloque subraya los enlaces dentro de sus descripciones. La descripción de
 * coss no lo hace, así que el subrayado se declara acá.
 */
export function AuthNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        'text-muted-foreground text-xs [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary',
        className,
      )}
    >
      {children}
    </p>
  )
}

export function AuthBackdrop() {
  return (
    <div aria-hidden="true" className="auth-glows pointer-events-none absolute inset-0 -z-10" />
  )
}

export function AuthGoogleButton({ label }: { label: string }) {
  return (
    <Field>
      <Button aria-label={label} className="w-full rounded-full" type="button" variant="outline">
        <Google aria-hidden="true" className="size-4" />
        Google
      </Button>
    </Field>
  )
}
