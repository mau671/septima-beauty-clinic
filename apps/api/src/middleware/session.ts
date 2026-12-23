import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../env'
import { can } from '../permissions'
import type { Permission } from '../permissions'

/** Carga la sesión si existe y la deja disponible; no exige nada. */
export const resolveSession = createMiddleware<AppEnv>(async (c, next) => {
  const session = await c.get('auth').api.getSession({ headers: c.req.raw.headers })
  c.set('session', session)
  await next()
})

export const requireSession = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.get('session')) {
    return c.json({ error: 'unauthorized' }, 401)
  }

  await next()
})

/**
 * Exige una acción concreta sobre un recurso. El rol sale de la sesión, nunca
 * del request, así que el mismo endpoint sirve a la landing y al panel.
 */
export function requirePermission(permission: Permission) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const session = c.get('session')

    if (!session) {
      return c.json({ error: 'unauthorized' }, 401)
    }

    if (!can(c.get('authz'), session.user.role, permission)) {
      return c.json({ error: 'forbidden' }, 403)
    }

    await next()
  })
}
