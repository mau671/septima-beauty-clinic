import type { Auth } from './auth'
import type { Authz } from './permissions'

export type Session = Auth['$Infer']['Session']

export type AppEnv = {
  Bindings: {
    DB: D1Database
    BUCKET: R2Bucket
    BETTER_AUTH_SECRET: string
    /** Único origen que puede llamar a la API con cookie. */
    WEB_ORIGIN: string
  }
  Variables: {
    auth: Auth
    authz: Authz
    session: Session | null
  }
}
