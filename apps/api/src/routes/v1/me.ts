import { Hono } from 'hono'
import { profileUpdateSchema } from '@septima/shared'
import { parseBody } from '../../lib/request'
import { requireSession } from '../../middleware/session'
import type { AppEnv } from '../../env'

/** El usuario de la sesión: quién es, qué rol tiene y edición del perfil. */
export const me = new Hono<AppEnv>()

me.get('/', requireSession, (c) => c.json({ data: c.get('session') }))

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
