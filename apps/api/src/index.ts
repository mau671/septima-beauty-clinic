import { Hono } from 'hono'
import { createDb } from '@septima/db'
import { createAuth } from './auth'
import { loadAuthz } from './lib/authz'
import { v1 } from './routes/v1'
import type { AppEnv } from './env'

const app = new Hono<AppEnv>()

/**
 * Una instancia de Better Auth por request, disponible como `c.get('auth')`.
 * Necesita los roles ya resueltos, así que se leen una vez y quedan también
 * como `c.get('authz')` para el resto de la API.
 *
 * Sin roles sembrados no se inventa nada: la API responde 503 y el problema se
 * ve, en vez de atender con permisos a medias.
 */
app.use('*', async (c, next) => {
  const authz = await loadAuthz(createDb(c.env.DB))
  c.set('authz', authz)

  if (!authz.defaultRole && c.req.path !== '/api/v1/health') {
    return c.json({ error: 'setup_required' }, 503)
  }

  c.set('auth', createAuth(c.env, authz, new URL(c.req.url).origin))
  await next()
})

// Better Auth atiende su propio subárbol y aporta el plugin de admin.
app.on(['GET', 'POST'], '/api/v1/auth/*', (c) => c.get('auth').handler(c.req.raw))

app.route('/api/v1', v1)

app.notFound((c) => c.json({ error: 'not_found' }, 404))

export type AppType = typeof app

export default app
