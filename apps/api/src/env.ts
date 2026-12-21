import type { Auth } from './auth'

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
  }
}
