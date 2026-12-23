import { cn } from '#/lib/utils.ts'

const LOGO_WIDTH = 512
const LOGO_HEIGHT = 533

/**
 * El logo viene en dos versiones, una para fondo claro y otra para fondo
 * oscuro. El tema se resuelve con la clase `dark` en el html, así que las dos
 * imágenes van montadas y el CSS muestra la que toca: cambiar de tema cambia
 * el logo sin pasar por JavaScript.
 */
export default function BrandLogo({ className }: { className?: string }) {
  return (
    <>
      {/* Con `lazy`, la versión oculta del otro tema no se descarga. */}
      <img
        src="/brand/logo-on-light.webp"
        alt=""
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        loading="lazy"
        decoding="async"
        className={cn(className, 'dark:hidden')}
      />
      <img
        src="/brand/logo-on-dark.webp"
        alt=""
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        loading="lazy"
        decoding="async"
        className={cn(className, 'hidden dark:block')}
      />
    </>
  )
}
