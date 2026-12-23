import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin } from 'better-auth/plugins'
import { createDb, schema } from '@septima/db'
import { ac } from './permissions'
import type { Authz } from './permissions'
import type { AppEnv } from './env'

/**
 * Una instancia por request: D1 no soporta transacciones interactivas. El
 * plugin de admin aporta los roles, los baneos y la administración de
 * usuarios; sus endpoints viven bajo el mismo `basePath` que el resto de auth.
 *
 * Los roles llegan resueltos desde la base (`loadAuthz`), así que acá no hay
 * ninguno escrito a mano. El único dato de rol que sale de la base es cuál
 * recibe quien se registra solo.
 *
 * `baseURL` es el origen del request que estamos atendiendo, que es el de la
 * API en los dos entornos y en producción coincide con el de la web, porque el
 * sitio tiene un solo hostname. Se pasa explícito en vez de dejar que Better
 * Auth lo deduzca, que es lo mismo pero sin una advertencia por request.
 * `WEB_ORIGIN` hace falta en desarrollo, donde la web corre en otro puerto.
 *
 * El correo no está conectado: sin `sendResetPassword` ni
 * `sendVerificationEmail`, Better Auth responde `RESET_PASSWORD_DISABLED` y no
 * manda nada. Eso es a propósito hasta que haya dominio, y conectar un
 * proveedor es agregar esas dos funciones.
 */
export function createAuth(env: AppEnv['Bindings'], authz: Authz, origin: string) {
  const db = createDb(env.DB)

  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: origin,
    basePath: '/api/v1/auth',
    database: drizzleAdapter(db, { provider: 'sqlite', schema }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
    },
    // El contador vive en D1 porque el de memoria es por isolate y no frena
    // nada en el borde.
    rateLimit: {
      storage: 'database',
    },
    trustedOrigins: [env.WEB_ORIGIN],
    plugins: [
      admin({
        ac,
        roles: authz.roles,
        defaultRole: authz.defaultRole ?? undefined,
      }),
    ],
  })
}

export type Auth = ReturnType<typeof createAuth>
