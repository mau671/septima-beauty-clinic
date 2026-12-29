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
    | '/console/content'
    | '/console/settings'
    | '/console/settings/appearance'
    | '/console/settings/business/clinic'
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
  actions,
  tabs,
}: {
  crumbs: Array<Crumb>
  /**
   * El nombre de la pantalla para lectores de pantalla. No se dibuja: la barra
   * lateral marca dónde estamos y el título competía con los campos.
   */
  title?: string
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
        {/* Una miga de un solo nivel repite el título: solo se dibuja cuando
            hay un nivel intermedio que no se ve en otro lado. */}
        {crumbs.length > 1 ? (
          <>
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
                          <BreadcrumbLink render={<Link to={crumb.to} />}>
                            {crumb.label}
                          </BreadcrumbLink>
                        )}
                      </BreadcrumbItem>
                      {last ? null : <BreadcrumbSeparator className="hidden md:block" />}
                    </Fragment>
                  )
                })}
              </BreadcrumbList>
            </Breadcrumb>
          </>
        ) : null}
      </div>

      {title ? <h1 className="sr-only">{title}</h1> : null}
      {actions ? (
        <div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>
      ) : null}

      {tabs}
    </header>
  )
}
