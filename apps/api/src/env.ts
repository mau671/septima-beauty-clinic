import type { Auth } from './auth'

export type Session = Auth['$Infer']['Session']

export type AppEnv = {
  Bindings: {
    DB: D1Database
    BUCKET: R2Bucket
    BETTER_AUTH_SECRET: string
    BETTER_AUTH_URL: string
    WEB_ORIGIN: string
  }
  Variables: {
    auth: Auth
    session: Session | null
  }
}
