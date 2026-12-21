import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' }

// Un solo Worker para la API: autenticación, lógica de negocio, D1 y R2.
export default defineConfig({
  worker: {
    name: 'septima-api',
    compatibilityDate: '2026-12-20',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint,
    observability: {
      enabled: true,
      logs: { enabled: true },
    },
    env: {
      DB: bindings.d1({ name: 'septima-db' }),
      BUCKET: bindings.r2({ name: 'septima-media' }),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.text('http://localhost:8788'),
      WEB_ORIGIN: bindings.text('http://localhost:3000'),
    },
  },
})
