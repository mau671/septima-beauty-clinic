import { Hono } from 'hono'
import type { Context } from 'hono'
import { cors } from 'hono/cors'
import { createAuth } from './auth'
import type { AppEnv } from './env'

const app = new Hono<AppEnv>()

app.use('*', async (c, next) => {
  c.set('auth', createAuth(c.env))
  await next()
})

app.use(
  '*',
  cors({
    origin: (_origin: string, c: Context<AppEnv>) => c.env.WEB_ORIGIN ?? '*',
    credentials: true,
  }),
)

app.get('/health', (c) => c.json({ ok: true, service: 'septima-api' }))

// Todas las rutas de Better Auth viven bajo /api/auth.
app.on(['GET', 'POST'], '/api/auth/*', (c) => c.get('auth').handler(c.req.raw))

app.get('/api/session', async (c) => {
  const session = await c.get('auth').api.getSession({ headers: c.req.raw.headers })
  return c.json({ session })
})

export type AppType = typeof app

export default app
