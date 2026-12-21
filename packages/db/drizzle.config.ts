import { defineConfig } from 'drizzle-kit'

// Genera el SQL de las migraciones. Se aplican con
// `cf d1 migrations apply <DATABASE_ID> --dir packages/db/migrations`
// y nunca con `drizzle-kit migrate`, para no tener dos aplicadores.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/schema.ts',
  out: './migrations',
})
