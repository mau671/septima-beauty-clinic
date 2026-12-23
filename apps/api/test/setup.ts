import { applyD1Migrations, env } from 'cloudflare:test'
import type { D1Migration } from '@cloudflare/vitest-plugin'

/**
 * Las pruebas corren contra el esquema real: sin esto, la API no encuentra la
 * tabla de roles y responde 503 en vez de ejercitar los permisos.
 *
 * La lista la arma `vitest.config.ts` con `readD1Migrations`, que lee el mismo
 * directorio que aplica `cf d1 migrations apply` en cada entorno.
 */
declare const __D1_MIGRATIONS__: Array<D1Migration>

await applyD1Migrations(env.DB, __D1_MIGRATIONS__)
