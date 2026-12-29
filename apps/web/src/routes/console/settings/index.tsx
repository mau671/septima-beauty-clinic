import { createFileRoute, redirect } from '@tanstack/react-router'

/**
 * La entrada de los ajustes. No tiene pantalla propia: manda a la primera que
 * el rol de la sesión pueda abrir, para que el enlace no termine en una tabla
 * que la API va a rechazar. Apariencia no pide permisos, así que es a donde
 * cae quien no administra ni cuentas ni roles.
 */
export const Route = createFileRoute('/console/settings/')({
  beforeLoad: ({ context }) => {
    const permissions = context.session?.permissions ?? []

    throw redirect({
      to: permissions.includes('clinic:update')
        ? '/console/settings/business/clinic'
        : permissions.includes('user:list')
          ? '/console/settings/business/users'
          : permissions.includes('role:read')
            ? '/console/settings/business/roles'
            : '/console/settings/appearance',
    })
  },
})
