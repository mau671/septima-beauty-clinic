import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { createDb, schema } from '@septima/db'
import type { AppEnv } from './env'

/** Una instancia por request: D1 no soporta transacciones interactivas. */
export function createAuth(env: AppEnv['Bindings']) {
  const db = createDb(env.DB)

  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    database: drizzleAdapter(db, { provider: 'sqlite', schema }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
    },
    trustedOrigins: [env.WEB_ORIGIN],
  })
}

export type Auth = ReturnType<typeof createAuth>
