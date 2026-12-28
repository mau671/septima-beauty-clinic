import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

// Las migraciones de `packages/db` se aplican antes de cada corrida (ver
// `test/setup.ts`). Es el mismo SQL que aplica `cf d1 migrations apply`.
const migrations = await readD1Migrations('../../packages/db/migrations')

// El primer request paga el arranque de workerd con los bindings de
// cloudflare.config.ts, así que el timeout por defecto de 5s no alcanza.
export default defineConfig({
  define: { __D1_MIGRATIONS__: JSON.stringify(migrations) },
  test: { testTimeout: 60_000, setupFiles: ['./test/setup.ts'] },
  // Los bindings que el Worker resuelve desde un archivo sin versionar se
  // declaran acá, para que las pruebas corran igual en CI que en una laptop.
  plugins: [
    cloudflareTest({
      config: true,
      miniflare: {
        bindings: {
          BETTER_AUTH_SECRET: 'secreto-de-pruebas',
          WEB_ORIGIN: 'http://localhost:3000',
        },
      },
    }),
  ],
})
