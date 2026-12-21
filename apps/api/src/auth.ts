import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin } from 'better-auth/plugins'
import { createDb, schema } from '@septima/db'
import { ac, roles } from './permissions'
import type { AppEnv } from './env'

/**
 * Una instancia por request: D1 no soporta transacciones interactivas.
 * El plugin de admin aporta los roles, los baneos y la administración de
 * usuarios; sus endpoints viven bajo el mismo `basePath` que el resto de auth.
 */
export function createAuth(env: AppEnv['Bindings']) {
  const db = createDb(env.DB)

  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    basePath: '/api/v1/auth',
    database: drizzleAdapter(db, { provider: 'sqlite', schema }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
    },
    trustedOrigins: [env.WEB_ORIGIN],
    plugins: [
      admin({
        ac,
        roles,
        defaultRole: 'client',
      }),
    ],
  })
}

export type Auth = ReturnType<typeof createAuth>
