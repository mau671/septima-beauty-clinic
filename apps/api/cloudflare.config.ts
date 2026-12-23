import { bindings, defineConfig, triggers } from 'cf/config'
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' }

/**
 * Un solo Worker para la API: autenticación, lógica de negocio, D1 y R2.
 *
 * El hostname y la zona son parte de cómo se llama el producto, no valores de
 * entorno: `septima.maugp.com` lo sirve la web como dominio propio y esta ruta
 * atiende `/api/v1/*`. Las rutas ganan sobre el dominio propio en el mismo
 * hostname, así que el sitio tiene un solo origen y la cookie de sesión es del
 * mismo sitio que la API que la emite.
 *
 * D1 lleva identificador y nombre. El nombre es lo que se lee, y el
 * identificador es lo que comparten el despliegue y la simulación local: el
 * servidor de desarrollo indexa su base por ese id, así que sin él
 * `cf d1 migrations apply --local` escribe en otra base y el Worker arranca
 * contra un esquema vacío. R2 va solo por nombre, que ahí no hay simulación
 * que direccionar. Los dos valores que no se escriben en este archivo son
 * secretos declarados por nombre: en desarrollo salen de `.env.development` y
 * en el despliegue de `--secrets-file`.
 */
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
    triggers: [triggers.fetch({ pattern: 'septima.maugp.com/api/v1/*', zone: 'maugp.com' })],
    env: {
      DB: bindings.d1({ id: '6bfba1ec-f1b4-4a92-b07e-8152e2e0ca57', name: 'septima-db' }),
      BUCKET: bindings.r2({ name: 'septima-media' }),
      BETTER_AUTH_SECRET: bindings.secret(),
      WEB_ORIGIN: bindings.secret(),
    },
  },
})
