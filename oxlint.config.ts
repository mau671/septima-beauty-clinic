import cloudflare from '@cloudflare/oxlint-config'
import { defineConfig } from 'oxlint'

// Reglas de Cloudflare para Workers, con tsrs como backend de tipos.
export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [
    ...cloudflare.ignorePatterns,
    'docs/**',
    '.agents/**',
    // Generado por TanStack Router en cada build.
    'apps/web/src/routeTree.gen.ts',
    'packages/db/migrations/**',
    // Código copiado de coss ui: se actualiza desde su registro, no a mano.
    'apps/web/src/components/ui/**',
    'apps/web/src/hooks/use-composer-*',
    'apps/web/src/hooks/use-media-query.ts',
    'apps/web/src/lib/composer-*',
    'apps/web/src/lib/utils.ts',
  ],
  overrides: [
    {
      // cf infiere los tipos del Worker desde un import de espacio de nombres.
      files: ['apps/api/cloudflare.config.ts'],
      rules: { 'import/no-namespace': 'off' },
    },
    {
      // TanStack Router interrumpe la navegación lanzando el objeto que
      // devuelve redirect(), no un Error. Es su forma documentada de redirigir.
      files: ['apps/web/src/routes/**'],
      rules: { 'typescript/only-throw-error': 'off' },
    },
    {
      // Los scripts de tools son de línea de comandos: ahí la salida es consola.
      files: ['tools/scripts/**'],
      rules: { 'no-console': 'off' },
    },
  ],
})
