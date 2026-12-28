import { Link } from '@tanstack/react-router'
import { Fragment } from 'react'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '#/components/ui/breadcrumb.tsx'
import { Separator } from '#/components/ui/separator.tsx'
import { SidebarTrigger } from '#/components/ui/sidebar.tsx'

type Crumb = {
  label: string
  to?:
    | '/'
    | '/console'
    | '/console/content'
    | '/console/settings'
    | '/console/settings/appearance'
    | '/console/settings/business/roles'
    | '/console/settings/business/users'
}

/**
 * La cabecera de una pantalla de la consola: el disparador de la barra, la miga
 * de pan y el título con lo que se pueda hacer ahí.
 *
 * El título nombra el contexto y no saluda: quien entra ya sabe que está en su
 * panel, lo que necesita saber es dónde está parado.
 *
 * Las tabs van acá abajo y no en la pantalla porque son navegación de la
 * sección: cambian de ruta, no de contenido, y se leen junto al título.
 */
export default function ConsoleHeader({
  crumbs,
  title,
  description,
  actions,
  tabs,
}: {
  crumbs: Array<Crumb>
  title: string
  description?: string
  actions?: React.ReactNode
  tabs?: React.ReactNode
}) {
  return (
    <header className="flex flex-col gap-6 px-4 pt-[env(safe-area-inset-top,0px)] pb-6">
      <div className="flex h-16 items-center gap-2">
        {/* Sin barra lateral en móvil no hay nada que disparar: ahí la
            navegación es el botón del borde inferior. */}
        <SidebarTrigger
          aria-label="Alternar la barra lateral"
          className="-ml-1 max-[800px]:hidden"
        />
        <Separator className="mr-2 h-4 max-[800px]:hidden" orientation="vertical" />
        <Breadcrumb>
          <BreadcrumbList>
            {crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1

              return (
                <Fragment key={crumb.label}>
                  <BreadcrumbItem className={last ? undefined : 'hidden md:block'}>
                    {last || !crumb.to ? (
                      <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink render={<Link to={crumb.to} />}>{crumb.label}</BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                  {last ? null : <BreadcrumbSeparator className="hidden md:block" />}
                </Fragment>
              )
            })}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading font-semibold text-2xl tracking-tight">{title}</h1>
          {description ? (
            <p className="max-w-prose text-muted-foreground text-sm">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>

      {tabs}
    </header>
  )
}
