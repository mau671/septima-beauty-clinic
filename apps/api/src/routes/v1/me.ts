import { Hono } from 'hono'
import { profileUpdateSchema } from '@septima/shared'
import { parseBody } from '../../lib/request'
import { requireSession } from '../../middleware/session'
import { permissionsOf } from '../../permissions'
import type { AppEnv } from '../../env'

/**
 * El usuario de la sesión: quién es, qué rol tiene, qué puede hacer y edición
 * del perfil. Los permisos van resueltos para que el panel no tenga que
 * repetir la tabla de roles en el navegador.
 */
export const me = new Hono<AppEnv>()

me.get('/', requireSession, (c) => {
  const session = c.get('session')
  const permissions = permissionsOf(c.get('authz'), session?.user.role)

  return c.json({ data: { ...session, permissions } })
})

me.patch('/', requireSession, async (c) => {
  const body = await parseBody(c, profileUpdateSchema)

  if (!body.ok) {
    return body.response
  }

  const user = await c.get('auth').api.updateUser({
    body: body.data,
    headers: c.req.raw.headers,
  })

  return c.json({ data: user })
})
