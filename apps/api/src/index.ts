import { Hono } from 'hono'
import type { Context } from 'hono'
import { cors } from 'hono/cors'
import { createAuth } from './auth'
import { v1 } from './routes/v1'
import type { AppEnv } from './env'

const app = new Hono<AppEnv>()

// Una instancia de Better Auth por request, disponible como `c.get('auth')`.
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

// Better Auth atiende su propio subárbol y aporta el plugin de admin.
app.on(['GET', 'POST'], '/api/v1/auth/*', (c) => c.get('auth').handler(c.req.raw))

app.route('/api/v1', v1)

app.notFound((c) => c.json({ error: 'not_found' }, 404))

export type AppType = typeof app

export default app
